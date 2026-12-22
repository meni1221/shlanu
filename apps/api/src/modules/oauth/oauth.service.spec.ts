import { describe, expect, it } from 'vitest';
import { createHash, randomBytes } from 'node:crypto';
import {
  OAuthError,
  OAuthRedirect,
  OAuthService,
  isValidRedirectUri,
  redirectUriMatches,
} from './oauth.service';

/** In-memory Prisma stand-in covering exactly the delegates OAuth uses. */
const fakePrisma = () => {
  const tables: Record<string, Record<string, unknown>[]> = {
    oAuthClient: [],
    oAuthAuthorizationCode: [],
    oAuthRefreshToken: [],
    oAuthClaimAttempt: [],
    apiToken: [],
  };
  let seq = 0;
  const delegate = (name: string) => ({
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row = { id: `${name}-${++seq}`, createdAt: new Date(), ...data };
      tables[name].push(row);
      return row;
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: Record<string, unknown>;
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }) => {
      const found = tables[name].find((r) =>
        Object.entries(where).every(([k, v]) => r[k] === v),
      );
      if (found) return Object.assign(found, update);
      const row = { id: `${name}-${++seq}`, createdAt: new Date(), ...create };
      tables[name].push(row);
      return row;
    },
    findUnique: async ({
      where,
      include,
    }: {
      where: Record<string, unknown>;
      include?: Record<string, boolean>;
    }) => {
      const row = tables[name].find((r) =>
        Object.entries(where).every(([k, v]) => r[k] === v),
      );
      if (!row) return null;
      if (include?.client) {
        const client = tables.oAuthClient.find((c) => c.id === row.clientId);
        return { ...row, client };
      }
      if (include?.user) return { ...row, user: { displayName: 'Test', email: 'a@b.co' } };
      return row;
    },
    update: async ({
      where,
      data,
    }: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      const row = tables[name].find((r) =>
        Object.entries(where).every(([k, v]) => r[k] === v),
      );
      if (!row) throw new Error('not found');
      for (const [k, v] of Object.entries(data)) {
        row[k] =
          v && typeof v === 'object' && 'increment' in (v as object)
            ? (row[k] as number) + (v as { increment: number }).increment
            : v;
      }
      return row;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      let count = 0;
      for (const row of tables[name]) {
        const match = Object.entries(where).every(([k, v]) =>
          v === null ? row[k] == null : row[k] === v,
        );
        if (match) {
          Object.assign(row, data);
          count += 1;
        }
      }
      return { count };
    },
  });
  return {
    tables,
    oAuthClient: delegate('oAuthClient'),
    oAuthAuthorizationCode: delegate('oAuthAuthorizationCode'),
    oAuthRefreshToken: delegate('oAuthRefreshToken'),
    oAuthClaimAttempt: delegate('oAuthClaimAttempt'),
    apiToken: delegate('apiToken'),
    familyMembership: { findFirst: async () => ({ id: 'membership-1' }) },
  };
};

const pkce = () => {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
};

const setup = async () => {
  const prisma = fakePrisma();
  const oauth = new OAuthService(prisma as never);
  const client = await oauth.registerClient({
    client_name: 'ChatGPT',
    redirect_uris: ['https://chatgpt.com/connector/oauth/callback'],
    token_endpoint_auth_method: 'none',
  });
  return { prisma, oauth, client };
};

describe('OAuth discovery metadata', () => {
  it('publishes a traversable PRM -> AS -> agent_auth chain', async () => {
    const { oauth } = await setup();
    const prm = oauth.protectedResourceMetadata();
    expect(prm.authorization_servers).toEqual(['https://shlanu.com']);
    expect(prm.resource).toBe('https://shlanu.com/mcp');
    const as = oauth.authorizationServerMetadata();
    expect(as.issuer).toBe('https://shlanu.com');
    expect(as.code_challenge_methods_supported).toContain('S256');
    expect(as.client_id_metadata_document_supported).toBe(true);
    expect(as.agent_auth.identity_endpoint).toBe('https://shlanu.com/agent/identity');
    expect(as.agent_auth.identity_types_supported).toEqual(['service_auth']);
    expect(as.agent_auth.skill).toBe('https://shlanu.com/auth.md');
  });
});

describe('redirect URI rules', () => {
  it('accepts https and loopback http, rejects fragments and plain http', () => {
    expect(isValidRedirectUri('https://chatgpt.com/cb')).toBe(true);
    expect(isValidRedirectUri('http://localhost:3000/cb')).toBe(true);
    expect(isValidRedirectUri('http://evil.example/cb')).toBe(false);
    expect(isValidRedirectUri('https://chatgpt.com/cb#frag')).toBe(false);
    expect(isValidRedirectUri('javascript:alert(1)')).toBe(false);
  });

  it('allows loopback port variation but nothing else', () => {
    expect(redirectUriMatches('http://localhost:3000/cb', 'http://localhost:9999/cb')).toBe(true);
    expect(redirectUriMatches('https://a.example/cb', 'https://a.example/other')).toBe(false);
  });
});

describe('authorization code flow with PKCE', () => {
  it('registers, consents, exchanges, refreshes with rotation, and revokes', async () => {
    const { oauth, client } = await setup();
    const { verifier, challenge } = pkce();
    const request = await oauth.validateAuthorize({
      response_type: 'code',
      client_id: client.client_id,
      redirect_uri: 'https://chatgpt.com/connector/oauth/callback',
      scope: 'tasks:read tasks:write offline_access',
      state: 'xyz',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: 'https://shlanu.com/mcp',
    });
    const redirect = await oauth.approveAuthorize(request, 'user-1', 'family-1');
    const url = new URL(redirect);
    expect(url.searchParams.get('state')).toBe('xyz');
    expect(url.searchParams.get('iss')).toBe('https://shlanu.com');
    const code = url.searchParams.get('code') as string;

    const tokens = await oauth.token({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      client_id: client.client_id,
      redirect_uri: 'https://chatgpt.com/connector/oauth/callback',
      resource: 'https://shlanu.com/mcp',
    });
    expect(tokens.access_token).toMatch(/^shlanu_/);
    expect(tokens.refresh_token).toMatch(/^shlanu_refresh_/);
    expect(tokens.scope).toContain('tasks:write');

    // Code is single-use.
    await expect(
      oauth.token({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        client_id: client.client_id,
      }),
    ).rejects.toMatchObject({ error: 'invalid_grant' });

    const refreshed = await oauth.token({
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      client_id: client.client_id,
    });
    expect(refreshed.access_token).not.toBe(tokens.access_token);

    // Reuse of the rotated refresh token revokes the chain.
    await expect(
      oauth.token({
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
        client_id: client.client_id,
      }),
    ).rejects.toMatchObject({ error: 'invalid_grant' });
    await expect(
      oauth.token({
        grant_type: 'refresh_token',
        refresh_token: refreshed.refresh_token,
        client_id: client.client_id,
      }),
    ).rejects.toMatchObject({ error: 'invalid_grant' });

    await oauth.revoke(refreshed.access_token);
    expect((await oauth.introspect(refreshed.access_token)).active).toBe(false);
  });

  it('rejects wrong PKCE verifier, missing PKCE, bad resource and unknown scope', async () => {
    const { oauth, client } = await setup();
    const { challenge } = pkce();
    const base = {
      response_type: 'code',
      client_id: client.client_id,
      redirect_uri: 'https://chatgpt.com/connector/oauth/callback',
      code_challenge: challenge,
      code_challenge_method: 'S256',
    };
    await expect(
      oauth.validateAuthorize({ ...base, code_challenge_method: 'plain' }),
    ).rejects.toBeInstanceOf(OAuthRedirect);
    await expect(
      oauth.validateAuthorize({ ...base, resource: 'https://evil.example/mcp' }),
    ).rejects.toBeInstanceOf(OAuthRedirect);
    await expect(oauth.validateAuthorize({ ...base, scope: 'admin' })).rejects.toBeInstanceOf(
      OAuthRedirect,
    );
    await expect(
      oauth.validateAuthorize({ ...base, redirect_uri: 'https://evil.example/cb' }),
    ).rejects.toMatchObject({ error: 'invalid_request' });

    const request = await oauth.validateAuthorize(base);
    const redirect = await oauth.approveAuthorize(request, 'user-1', 'family-1');
    const code = new URL(redirect).searchParams.get('code') as string;
    await expect(
      oauth.token({
        grant_type: 'authorization_code',
        code,
        code_verifier: 'wrong-verifier-wrong-verifier-wrong-verifier',
        client_id: client.client_id,
      }),
    ).rejects.toMatchObject({ error: 'invalid_grant' });
  });

  it('rejects confidential-client registration and bad redirect URIs', async () => {
    const { oauth } = await setup();
    await expect(
      oauth.registerClient({
        redirect_uris: ['https://a.example/cb'],
        token_endpoint_auth_method: 'client_secret_post',
      }),
    ).rejects.toBeInstanceOf(OAuthError);
    await expect(
      oauth.registerClient({ redirect_uris: ['http://a.example/cb'] }),
    ).rejects.toMatchObject({ error: 'invalid_redirect_uri' });
  });
});

describe('auth.md service_auth claim ceremony', () => {
  it('registers, waits for approval, then exchanges exactly once', async () => {
    const { oauth } = await setup();
    const started = await oauth.startClaim({
      type: 'service_auth',
      login_hint: 'User@Example.com',
      scope: 'tasks:read calendar:read',
      client_name: 'Some Agent',
    });
    expect(started.claim.user_code).toMatch(/^\d{6}$/);
    expect(started.claim.verification_uri).toBe('https://shlanu.com/agent/claim');

    await expect(
      oauth.token({
        grant_type: 'urn:workos:agent-auth:grant-type:claim',
        claim_token: started.claim.token,
      }),
    ).rejects.toMatchObject({ error: 'authorization_pending' });

    // A different signed-in account cannot approve someone else's claim.
    await expect(
      oauth.completeClaim(started.claim.user_code, true, 'user-2', 'family-2', 'other@example.com'),
    ).rejects.toMatchObject({ error: 'access_denied' });

    await oauth.completeClaim(
      started.claim.user_code,
      true,
      'user-1',
      'family-1',
      'user@example.com',
    );
    const tokens = await oauth.token({
      grant_type: 'urn:workos:agent-auth:grant-type:claim',
      claim_token: started.claim.token,
    });
    expect(tokens.access_token).toMatch(/^shlanu_/);
    expect(tokens.scope).toBe('tasks:read calendar:read');
    await expect(
      oauth.token({
        grant_type: 'urn:workos:agent-auth:grant-type:claim',
        claim_token: started.claim.token,
      }),
    ).rejects.toMatchObject({ error: 'invalid_grant' });
  });

  it('rejects identity_assertion and missing login_hint honestly', async () => {
    const { oauth } = await setup();
    await expect(oauth.startClaim({ type: 'identity_assertion' })).rejects.toMatchObject({
      error: 'unsupported_identity_type',
    });
    await expect(oauth.startClaim({ type: 'service_auth' })).rejects.toMatchObject({
      error: 'invalid_request',
    });
  });
});

describe('claim preview and userinfo scopes', () => {
  it('previews who is asking, for what, and for which account', async () => {
    const { oauth } = await setup();
    const started = await oauth.startClaim({
      type: 'service_auth',
      login_hint: 'user@example.com',
      scope: 'tasks:read budget:read',
      client_name: 'Some Agent',
    });

    const preview = await oauth.previewClaim(started.claim.user_code, 'user@example.com');
    expect(preview).toEqual({
      clientName: 'Some Agent',
      scopes: ['tasks:read', 'budget:read'],
      loginHint: 'user@example.com',
      emailMatches: true,
    });

    const other = await oauth.previewClaim(started.claim.user_code, 'other@example.com');
    expect(other.emailMatches).toBe(false);

    await expect(oauth.previewClaim('000000', 'user@example.com')).rejects.toMatchObject({
      error: 'invalid_grant',
    });
  });

  it('requires openid/profile for userinfo and shapes the answer by scope', async () => {
    const { oauth, client } = await setup();
    const issue = async (scope: string) => {
      const { verifier, challenge } = pkce();
      const request = await oauth.validateAuthorize({
        response_type: 'code',
        client_id: client.client_id,
        redirect_uri: 'https://chatgpt.com/connector/oauth/callback',
        scope,
        code_challenge: challenge,
        code_challenge_method: 'S256',
      });
      const redirect = await oauth.approveAuthorize(request, 'user-1', 'family-1');
      const code = new URL(redirect).searchParams.get('code') as string;
      return oauth.token({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        client_id: client.client_id,
        redirect_uri: 'https://chatgpt.com/connector/oauth/callback',
      });
    };

    // A family-data token must not hand out the account identity.
    const dataOnly = await issue('tasks:read');
    await expect(oauth.userinfo(dataOnly.access_token)).rejects.toMatchObject({
      error: 'insufficient_scope',
      status: 403,
    });

    const openidOnly = await issue('openid tasks:read');
    await expect(oauth.userinfo(openidOnly.access_token)).resolves.toEqual({
      sub: 'user-1',
    });

    const withProfile = await issue('openid profile tasks:read');
    await expect(oauth.userinfo(withProfile.access_token)).resolves.toEqual({
      sub: 'user-1',
      name: 'Test',
      email: 'a@b.co',
    });
  });
});
