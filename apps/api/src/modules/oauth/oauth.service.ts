import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { AGENT_SCOPES, isAgentScope } from '../agent/agent.constants';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  CLAIM_GRANT_TYPE,
  CLAIM_TTL_SECONDS,
  CODE_TTL_SECONDS,
  DEFAULT_SCOPES,
  OAUTH_ISSUER,
  OAUTH_RESOURCES,
  OAUTH_SCOPES,
  OAuthScope,
  REFRESH_TOKEN_TTL_SECONDS,
  isOAuthScope,
} from './oauth.constants';

/** OAuth protocol error, rendered as { error, error_description } (RFC 6749 §5.2). */
export class OAuthError extends Error {
  constructor(
    readonly error: string,
    readonly description: string,
    readonly status = 400,
  ) {
    super(description);
  }
}

const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
const secret = (prefix: string): string => `${prefix}${randomBytes(32).toString('hex')}`;

const parseScopes = (raw: unknown): OAuthScope[] => {
  if (typeof raw !== 'string' || !raw.trim()) return [...DEFAULT_SCOPES];
  const requested = raw.split(/\s+/).filter(Boolean);
  const unknown = requested.filter((s) => !isOAuthScope(s));
  if (unknown.length) {
    throw new OAuthError('invalid_scope', `Unknown scope(s): ${unknown.join(', ')}`);
  }
  return [...new Set(requested)] as OAuthScope[];
};

const storedScopes = (raw: unknown): OAuthScope[] =>
  Array.isArray(raw) ? raw.filter(isOAuthScope) : [];

/**
 * A redirect URI is acceptable when it is HTTPS, or HTTP on a loopback
 * interface (native/CLI clients, RFC 8252). Fragments are never allowed.
 */
export const isValidRedirectUri = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    if (url.hash) return false;
    if (url.protocol === 'https:') return true;
    return (
      url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    );
  } catch {
    return false;
  }
};

/**
 * Redirect URI match: exact, except loopback URIs may vary the port
 * (RFC 8252 §7.3 — native clients bind an ephemeral port).
 */
export const redirectUriMatches = (registered: string, presented: string): boolean => {
  if (registered === presented) return true;
  try {
    const a = new URL(registered);
    const b = new URL(presented);
    const loopback = (u: URL) =>
      u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
    return (
      loopback(a) &&
      loopback(b) &&
      a.hostname === b.hostname &&
      a.pathname === b.pathname &&
      a.search === b.search
    );
  } catch {
    return false;
  }
};

export interface AuthorizeRequest {
  clientId: string;
  clientName: string;
  redirectUri: string;
  scopes: OAuthScope[];
  state?: string;
  codeChallenge: string;
  resource?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  scope: string;
  refresh_token?: string;
}

/**
 * OAuth 2.1 authorization server for the MCP resource.
 *
 * Public clients only (ChatGPT / MCP hosts): authorization code + PKCE S256,
 * dynamic client registration (RFC 7591) and Client ID Metadata Documents,
 * rotating refresh tokens with reuse detection, revocation (RFC 7009), and
 * the auth.md service_auth claim ceremony. Access tokens are opaque,
 * short-lived and stored as SHA-256 hashes in the same table as personal
 * API tokens, so the MCP endpoint authenticates both identically and the
 * owner can revoke an OAuth grant from Settings like any other token.
 */
@Injectable()
export class OAuthService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Discovery -----------------------------------------------------------

  authorizationServerMetadata() {
    return {
      issuer: OAUTH_ISSUER,
      authorization_endpoint: `${OAUTH_ISSUER}/oauth/authorize`,
      token_endpoint: `${OAUTH_ISSUER}/oauth/token`,
      registration_endpoint: `${OAUTH_ISSUER}/oauth/register`,
      revocation_endpoint: `${OAUTH_ISSUER}/oauth/revoke`,
      introspection_endpoint: `${OAUTH_ISSUER}/oauth/introspect`,
      userinfo_endpoint: `${OAUTH_ISSUER}/oauth/userinfo`,
      scopes_supported: [...OAUTH_SCOPES],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token', CLAIM_GRANT_TYPE],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      code_challenge_methods_supported: ['S256'],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
      service_documentation: `${OAUTH_ISSUER}/developers`,
      ui_locales_supported: ['he', 'en'],
      // WorkOS auth.md agent registration. Only service_auth is real here:
      // an agent registers with the user's email and the signed-in user
      // approves a short code. identity_assertion / ID-JAG is not offered.
      agent_auth: {
        skill: `${OAUTH_ISSUER}/auth.md`,
        identity_endpoint: `${OAUTH_ISSUER}/agent/identity`,
        claim_endpoint: `${OAUTH_ISSUER}/agent/identity/claim`,
        identity_types_supported: ['service_auth'],
      },
    };
  }

  protectedResourceMetadata(resource: string = OAUTH_RESOURCES[0]) {
    return {
      resource,
      authorization_servers: [OAUTH_ISSUER],
      scopes_supported: [...AGENT_SCOPES],
      bearer_methods_supported: ['header'],
      resource_name: 'Shlanu MCP server',
      resource_documentation: `${OAUTH_ISSUER}/developers`,
      agent_auth: {
        identity_types_supported: ['service_auth'],
        skill: `${OAUTH_ISSUER}/auth.md`,
      },
    };
  }

  // --- Client registration (RFC 7591) and CIMD ------------------------------

  async registerClient(body: Record<string, unknown>) {
    const redirectUris = body.redirect_uris;
    if (
      !Array.isArray(redirectUris) ||
      !redirectUris.length ||
      redirectUris.length > 10 ||
      !redirectUris.every(isValidRedirectUri)
    ) {
      throw new OAuthError(
        'invalid_redirect_uri',
        'redirect_uris must be 1-10 HTTPS URIs (or http loopback), without fragments',
      );
    }
    const grantTypes = Array.isArray(body.grant_types)
      ? body.grant_types.filter(
          (g): g is string => g === 'authorization_code' || g === 'refresh_token',
        )
      : ['authorization_code', 'refresh_token'];
    if (!grantTypes.includes('authorization_code')) {
      throw new OAuthError('invalid_client_metadata', 'grant_types must include authorization_code');
    }
    const authMethod = body.token_endpoint_auth_method ?? 'none';
    if (authMethod !== 'none') {
      throw new OAuthError(
        'invalid_client_metadata',
        'Only public clients are supported: token_endpoint_auth_method must be "none" with PKCE S256',
      );
    }
    const name =
      typeof body.client_name === 'string' && body.client_name.trim()
        ? body.client_name.trim().slice(0, 120)
        : 'MCP client';
    const scopes = typeof body.scope === 'string' ? parseScopes(body.scope) : [...OAUTH_SCOPES];
    const clientId = secret('shlanu_client_');
    await this.prisma.oAuthClient.create({
      data: { clientId, name, redirectUris, grantTypes, scopes },
    });
    return {
      client_id: clientId,
      client_name: name,
      redirect_uris: redirectUris,
      grant_types: grantTypes,
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: scopes.join(' '),
    };
  }

  /**
   * Resolve a client by id. An HTTPS URL client_id is a Client ID Metadata
   * Document: fetch it, require its client_id to match the URL exactly, and
   * cache the registration. SSRF guards: HTTPS only, no credentials, no
   * loopback/private hostnames, short timeout, small body.
   */
  async resolveClient(clientId: string) {
    const existing = await this.prisma.oAuthClient.findUnique({ where: { clientId } });
    if (existing) return existing;
    if (!clientId.startsWith('https://')) return null;

    let url: URL;
    try {
      url = new URL(clientId);
    } catch {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (
      url.username ||
      url.password ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
      host.includes(':')
    ) {
      return null;
    }
    let doc: Record<string, unknown>;
    try {
      const response = await fetch(clientId, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
        redirect: 'error',
      });
      if (!response.ok) return null;
      const text = await response.text();
      if (text.length > 64_000) return null;
      doc = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return null;
    }
    if (doc.client_id !== clientId) return null;
    const redirectUris = Array.isArray(doc.redirect_uris)
      ? doc.redirect_uris.filter(isValidRedirectUri)
      : [];
    if (!redirectUris.length) return null;
    const name =
      typeof doc.client_name === 'string' && doc.client_name.trim()
        ? doc.client_name.trim().slice(0, 120)
        : host;
    return this.prisma.oAuthClient.upsert({
      where: { clientId },
      create: {
        clientId,
        name,
        redirectUris,
        grantTypes: ['authorization_code', 'refresh_token'],
        scopes: [...OAUTH_SCOPES],
      },
      update: { name, redirectUris },
    });
  }

  // --- Authorization --------------------------------------------------------

  /** Validate an authorize request; errors that may redirect carry the URI. */
  async validateAuthorize(query: Record<string, string | undefined>): Promise<AuthorizeRequest> {
    const clientId = query.client_id ?? '';
    const client = clientId ? await this.resolveClient(clientId) : null;
    if (!client) {
      throw new OAuthError('invalid_client', 'Unknown client_id; register first or use a CIMD URL');
    }
    const registered = Array.isArray(client.redirectUris)
      ? (client.redirectUris as string[])
      : [];
    const redirectUri = query.redirect_uri ?? (registered.length === 1 ? registered[0] : '');
    if (!redirectUri || !registered.some((uri) => redirectUriMatches(uri, redirectUri))) {
      throw new OAuthError('invalid_request', 'redirect_uri does not match a registered URI');
    }
    // From here the redirect URI is trusted, so protocol errors go back to it.
    const fail = (error: string, description: string): never => {
      const target = new URL(redirectUri);
      target.searchParams.set('error', error);
      target.searchParams.set('error_description', description);
      target.searchParams.set('iss', OAUTH_ISSUER);
      if (query.state) target.searchParams.set('state', query.state);
      throw new OAuthRedirect(target.toString());
    };
    if (query.response_type !== 'code') fail('unsupported_response_type', 'response_type must be code');
    if (!query.code_challenge || query.code_challenge_method !== 'S256') {
      fail('invalid_request', 'PKCE S256 is required: code_challenge + code_challenge_method=S256');
    }
    if (query.resource && !(OAUTH_RESOURCES as readonly string[]).includes(query.resource)) {
      fail('invalid_target', `resource must be one of ${OAUTH_RESOURCES.join(', ')}`);
    }
    let scopes: OAuthScope[];
    try {
      scopes = parseScopes(query.scope);
    } catch (error) {
      return fail('invalid_scope', (error as OAuthError).description);
    }
    return {
      clientId,
      clientName: client.name,
      redirectUri,
      scopes,
      state: query.state,
      codeChallenge: query.code_challenge as string,
      resource: query.resource,
    };
  }

  /** Consent approved: mint a single-use code and return the redirect URL. */
  async approveAuthorize(
    request: AuthorizeRequest,
    userId: string,
    familyId: string,
  ): Promise<string> {
    const client = await this.resolveClient(request.clientId);
    if (!client) throw new OAuthError('invalid_client', 'Unknown client_id');
    const code = secret('shlanu_code_');
    await this.prisma.oAuthAuthorizationCode.create({
      data: {
        codeHash: hash(code),
        clientId: client.id,
        userId,
        familyId,
        redirectUri: request.redirectUri,
        scopes: request.scopes,
        codeChallenge: request.codeChallenge,
        resource: request.resource ?? null,
        expiresAt: new Date(Date.now() + CODE_TTL_SECONDS * 1000),
      },
    });
    const target = new URL(request.redirectUri);
    target.searchParams.set('code', code);
    target.searchParams.set('iss', OAUTH_ISSUER);
    if (request.state) target.searchParams.set('state', request.state);
    return target.toString();
  }

  denyAuthorize(request: AuthorizeRequest): string {
    const target = new URL(request.redirectUri);
    target.searchParams.set('error', 'access_denied');
    target.searchParams.set('error_description', 'The user denied the request');
    target.searchParams.set('iss', OAUTH_ISSUER);
    if (request.state) target.searchParams.set('state', request.state);
    return target.toString();
  }

  // --- Token endpoint ---------------------------------------------------------

  async token(body: Record<string, string | undefined>): Promise<TokenResponse> {
    switch (body.grant_type) {
      case 'authorization_code':
        return this.exchangeCode(body);
      case 'refresh_token':
        return this.refresh(body);
      case CLAIM_GRANT_TYPE:
        return this.exchangeClaim(body);
      default:
        throw new OAuthError(
          'unsupported_grant_type',
          'grant_type must be authorization_code, refresh_token, or the auth.md claim grant',
        );
    }
  }

  private async exchangeCode(body: Record<string, string | undefined>): Promise<TokenResponse> {
    if (!body.code || !body.code_verifier || !body.client_id) {
      throw new OAuthError('invalid_request', 'code, code_verifier and client_id are required');
    }
    const row = await this.prisma.oAuthAuthorizationCode.findUnique({
      where: { codeHash: hash(body.code) },
      include: { client: true },
    });
    if (!row || row.client.clientId !== body.client_id) {
      throw new OAuthError('invalid_grant', 'Unknown authorization code');
    }
    if (row.usedAt || row.expiresAt.getTime() < Date.now()) {
      throw new OAuthError('invalid_grant', 'Authorization code expired or already used');
    }
    if (body.redirect_uri && !redirectUriMatches(row.redirectUri, body.redirect_uri)) {
      throw new OAuthError('invalid_grant', 'redirect_uri does not match the authorization request');
    }
    if (body.resource && row.resource && body.resource !== row.resource) {
      throw new OAuthError('invalid_target', 'resource does not match the authorization request');
    }
    const challenge = createHash('sha256').update(body.code_verifier).digest('base64url');
    const a = Buffer.from(challenge);
    const b = Buffer.from(row.codeChallenge);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new OAuthError('invalid_grant', 'PKCE verification failed');
    }
    // Single use: claim the code before issuing anything.
    const claimed = await this.prisma.oAuthAuthorizationCode.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (!claimed.count) throw new OAuthError('invalid_grant', 'Authorization code already used');
    return this.issueTokens({
      clientRowId: row.clientId,
      clientName: row.client.name,
      userId: row.userId,
      familyId: row.familyId,
      scopes: storedScopes(row.scopes),
      resource: row.resource ?? undefined,
    });
  }

  private async refresh(body: Record<string, string | undefined>): Promise<TokenResponse> {
    if (!body.refresh_token || !body.client_id) {
      throw new OAuthError('invalid_request', 'refresh_token and client_id are required');
    }
    const row = await this.prisma.oAuthRefreshToken.findUnique({
      where: { tokenHash: hash(body.refresh_token) },
      include: { client: true },
    });
    if (!row || row.client.clientId !== body.client_id) {
      throw new OAuthError('invalid_grant', 'Unknown refresh token');
    }
    if (row.rotatedAt) {
      // Reuse of a rotated token means it leaked: revoke the whole chain.
      await this.prisma.oAuthRefreshToken.updateMany({
        where: { userId: row.userId, clientId: row.clientId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new OAuthError('invalid_grant', 'Refresh token reuse detected; all tokens revoked');
    }
    if (row.revokedAt || row.expiresAt.getTime() < Date.now()) {
      throw new OAuthError('invalid_grant', 'Refresh token expired or revoked');
    }
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId: row.familyId, userId: row.userId },
      select: { id: true },
    });
    if (!membership) {
      throw new OAuthError('invalid_grant', 'User is no longer a member of this family');
    }
    if (body.resource && row.resource && body.resource !== row.resource) {
      throw new OAuthError('invalid_target', 'resource does not match the original grant');
    }
    let scopes = storedScopes(row.scopes);
    if (body.scope) {
      const narrowed = parseScopes(body.scope);
      if (!narrowed.every((s) => scopes.includes(s))) {
        throw new OAuthError('invalid_scope', 'scope must be a subset of the original grant');
      }
      scopes = narrowed;
    }
    const rotated = await this.prisma.oAuthRefreshToken.updateMany({
      where: { id: row.id, rotatedAt: null, revokedAt: null },
      data: { rotatedAt: new Date() },
    });
    if (!rotated.count) throw new OAuthError('invalid_grant', 'Refresh token already used');
    return this.issueTokens({
      clientRowId: row.clientId,
      clientName: row.client.name,
      userId: row.userId,
      familyId: row.familyId,
      scopes,
      resource: row.resource ?? undefined,
    });
  }

  private async issueTokens(input: {
    clientRowId: string;
    clientName: string;
    userId: string;
    familyId: string;
    scopes: OAuthScope[];
    resource?: string;
  }): Promise<TokenResponse> {
    // The access-token row carries the agent scopes the MCP checks, plus
    // the identity scopes `userinfo` enforces. `offline_access` stays on
    // the refresh token only. Dropping openid/profile here (as this used
    // to) made every userinfo call look unscoped.
    const accessScopes = input.scopes.filter(
      (scope) => isAgentScope(scope) || scope === 'openid' || scope === 'profile'
    );
    const accessToken = secret('shlanu_');
    await this.prisma.apiToken.create({
      data: {
        userId: input.userId,
        familyId: input.familyId,
        name: `OAuth: ${input.clientName}`.slice(0, 80),
        tokenHash: hash(accessToken),
        prefix: accessToken.slice(0, 14),
        scopes: accessScopes,
        expiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000),
      },
    });
    // A refresh token is long-lived access: issue one only when the user
    // actually granted offline_access on the consent screen.
    const refreshToken = input.scopes.includes('offline_access')
      ? secret('shlanu_refresh_')
      : undefined;
    if (refreshToken) await this.prisma.oAuthRefreshToken.create({
      data: {
        tokenHash: hash(refreshToken),
        clientId: input.clientRowId,
        userId: input.userId,
        familyId: input.familyId,
        scopes: input.scopes,
        resource: input.resource ?? null,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      },
    });
    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      scope: input.scopes.join(' '),
      refresh_token: refreshToken,
    };
  }

  // --- Revocation / introspection / userinfo --------------------------------

  async revoke(token: string | undefined): Promise<void> {
    if (!token) return;
    const tokenHash = hash(token);
    await this.prisma.apiToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.prisma.oAuthRefreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async introspect(token: string | undefined) {
    if (!token) return { active: false };
    const tokenHash = hash(token);
    const access = await this.prisma.apiToken.findUnique({ where: { tokenHash } });
    if (access && !access.revokedAt && (!access.expiresAt || access.expiresAt > new Date())) {
      return {
        active: true,
        token_type: 'Bearer',
        scope: storedScopes(access.scopes).join(' '),
        sub: access.userId,
        exp: access.expiresAt ? Math.floor(access.expiresAt.getTime() / 1000) : undefined,
      };
    }
    const refresh = await this.prisma.oAuthRefreshToken.findUnique({
      where: { tokenHash },
      include: { client: true },
    });
    if (refresh && !refresh.revokedAt && !refresh.rotatedAt && refresh.expiresAt > new Date()) {
      return {
        active: true,
        token_type: 'refresh_token',
        client_id: refresh.client.clientId,
        scope: storedScopes(refresh.scopes).join(' '),
        sub: refresh.userId,
        exp: Math.floor(refresh.expiresAt.getTime() / 1000),
      };
    }
    return { active: false };
  }

  async userinfo(bearer: string | undefined) {
    if (!bearer) throw new OAuthError('invalid_token', 'Bearer token required', 401);
    const row = await this.prisma.apiToken.findUnique({
      where: { tokenHash: hash(bearer) },
      include: { user: true },
    });
    if (!row || row.revokedAt || (row.expiresAt && row.expiresAt < new Date())) {
      throw new OAuthError('invalid_token', 'Token is invalid, expired or revoked', 401);
    }
    // Identity is its own grant: a token minted for family data (tasks,
    // calendar, ...) must not also hand out the account's name and email.
    // `openid` identifies the account; `profile` adds name and email.
    const scopes = storedScopes(row.scopes);
    if (!scopes.includes('openid') && !scopes.includes('profile')) {
      throw new OAuthError(
        'insufficient_scope',
        'userinfo requires the openid or profile scope',
        403
      );
    }
    return {
      sub: row.userId,
      ...(scopes.includes('profile')
        ? { name: row.user.displayName, email: row.user.email }
        : {}),
    };
  }

  // --- auth.md service_auth claim ceremony -----------------------------------

  async startClaim(body: Record<string, unknown>) {
    if (body.type !== 'service_auth') {
      throw new OAuthError(
        'unsupported_identity_type',
        'Only service_auth is supported: register with the user email, the user approves a code. See https://shlanu.com/auth.md',
      );
    }
    const loginHint =
      typeof body.login_hint === 'string'
        ? body.login_hint.trim().toLowerCase().slice(0, 254)
        : typeof body.email === 'string'
          ? body.email.trim().toLowerCase().slice(0, 254)
          : undefined;
    if (!loginHint || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(loginHint)) {
      throw new OAuthError('invalid_request', 'login_hint (the user email) is required for service_auth');
    }
    const scopes = parseScopes(typeof body.scope === 'string' ? body.scope : undefined);
    const claimToken = secret('shlanu_claim_');
    const userCode = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.oAuthClaimAttempt.create({
      data: {
        tokenHash: hash(claimToken),
        userCodeHash: hash(userCode),
        loginHint,
        clientName:
          typeof body.client_name === 'string' ? body.client_name.trim().slice(0, 120) : null,
        scopes,
        status: 'pending',
        expiresAt: new Date(Date.now() + CLAIM_TTL_SECONDS * 1000),
      },
    });
    return {
      type: 'service_auth',
      claim: {
        token: claimToken,
        user_code: userCode,
        verification_uri: `${OAUTH_ISSUER}/agent/claim`,
        verification_uri_complete: `${OAUTH_ISSUER}/agent/claim?user_code=${userCode}`,
        expires_in: CLAIM_TTL_SECONDS,
        interval: 5,
      },
      token_endpoint: `${OAUTH_ISSUER}/oauth/token`,
      grant_type: CLAIM_GRANT_TYPE,
    };
  }

  /** Restart the ceremony for an existing claim token (new user code). */
  async restartClaim(body: Record<string, unknown>) {
    const token = typeof body.claim_token === 'string' ? body.claim_token : '';
    const row = token
      ? await this.prisma.oAuthClaimAttempt.findUnique({ where: { tokenHash: hash(token) } })
      : null;
    if (!row || row.consumedAt || row.status === 'denied') {
      throw new OAuthError('invalid_grant', 'Unknown or finished claim token');
    }
    const userCode = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.oAuthClaimAttempt.update({
      where: { id: row.id },
      data: {
        userCodeHash: hash(userCode),
        status: 'pending',
        userId: null,
        familyId: null,
        attempts: 0,
        expiresAt: new Date(Date.now() + CLAIM_TTL_SECONDS * 1000),
      },
    });
    return {
      claim: {
        user_code: userCode,
        verification_uri: `${OAUTH_ISSUER}/agent/claim`,
        verification_uri_complete: `${OAUTH_ISSUER}/agent/claim?user_code=${userCode}`,
        expires_in: CLAIM_TTL_SECONDS,
        interval: 5,
      },
    };
  }

  /**
   * What the approval page shows before anyone can approve: who is asking,
   * for what, and for which account. Approving used to be blind — a code in
   * a link, one click, no name, no scopes, no target email — so a code
   * forwarded by a stranger looked exactly like one the user started.
   * Looking a claim up counts as an attempt, like completing it, so the
   * page cannot be used to probe codes for free.
   */
  async previewClaim(userCode: string, userEmail: string) {
    const row = await this.prisma.oAuthClaimAttempt.findUnique({
      where: { userCodeHash: hash(userCode.trim()) },
    });
    if (!row || row.consumedAt || row.expiresAt < new Date() || row.status !== 'pending') {
      throw new OAuthError('invalid_grant', 'הקוד אינו תקף או שפג תוקפו');
    }
    if (row.attempts >= 5) throw new OAuthError('invalid_grant', 'יותר מדי ניסיונות');
    await this.prisma.oAuthClaimAttempt.update({
      where: { id: row.id },
      data: { attempts: { increment: 1 } },
    });
    return {
      clientName: row.clientName,
      scopes: storedScopes(row.scopes),
      loginHint: row.loginHint,
      emailMatches: !row.loginHint || row.loginHint === userEmail.toLowerCase(),
    };
  }

  /** The signed-in user approves (or denies) the code the agent showed them. */
  async completeClaim(
    userCode: string,
    approve: boolean,
    userId: string,
    familyId: string,
    userEmail: string,
  ) {
    const row = await this.prisma.oAuthClaimAttempt.findUnique({
      where: { userCodeHash: hash(userCode.trim()) },
    });
    if (!row || row.consumedAt || row.expiresAt < new Date() || row.status !== 'pending') {
      throw new OAuthError('invalid_grant', 'הקוד אינו תקף או שפג תוקפו');
    }
    if (row.attempts >= 5) throw new OAuthError('invalid_grant', 'יותר מדי ניסיונות');
    await this.prisma.oAuthClaimAttempt.update({
      where: { id: row.id },
      data: { attempts: { increment: 1 } },
    });
    if (row.loginHint && row.loginHint !== userEmail.toLowerCase()) {
      throw new OAuthError(
        'access_denied',
        'הבקשה נפתחה עבור כתובת אימייל אחרת מהחשבון המחובר',
        403,
      );
    }
    await this.prisma.oAuthClaimAttempt.update({
      where: { id: row.id },
      data: approve
        ? { status: 'approved', userId, familyId }
        : { status: 'denied', consumedAt: new Date() },
    });
    return { status: approve ? 'approved' : 'denied', scopes: storedScopes(row.scopes) };
  }

  private async exchangeClaim(body: Record<string, string | undefined>): Promise<TokenResponse> {
    const token = body.claim_token ?? body.assertion ?? '';
    if (!token) throw new OAuthError('invalid_request', 'claim_token is required');
    const row = await this.prisma.oAuthClaimAttempt.findUnique({
      where: { tokenHash: hash(token) },
    });
    if (!row || row.consumedAt) throw new OAuthError('invalid_grant', 'Unknown claim token');
    if (row.expiresAt < new Date()) throw new OAuthError('expired_token', 'Claim attempt expired');
    if (row.status === 'pending') {
      throw new OAuthError('authorization_pending', 'The user has not approved the code yet');
    }
    if (row.status !== 'approved' || !row.userId || !row.familyId) {
      throw new OAuthError('access_denied', 'The user denied the request');
    }
    const claimed = await this.prisma.oAuthClaimAttempt.updateMany({
      where: { id: row.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (!claimed.count) throw new OAuthError('invalid_grant', 'Claim already exchanged');
    // The claim grant issues tokens under a synthetic per-agent client row so
    // refresh rotation and revocation behave exactly like the code flow.
    const clientId = `claim:${row.id}`;
    const client = await this.prisma.oAuthClient.upsert({
      where: { clientId },
      create: {
        clientId,
        name: row.clientName ?? 'Agent (claim)',
        redirectUris: [],
        grantTypes: ['refresh_token'],
        scopes: storedScopes(row.scopes),
      },
      update: {},
    });
    return this.issueTokens({
      clientRowId: client.id,
      clientName: client.name,
      userId: row.userId,
      familyId: row.familyId,
      scopes: storedScopes(row.scopes),
    });
  }
}

/** Authorize-time protocol error that is reported via the redirect URI. */
export class OAuthRedirect extends Error {
  constructor(readonly url: string) {
    super(url);
  }
}
