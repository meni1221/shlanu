import {
  Body, Controller, Delete, Get, Headers, HttpCode, Param, Post, Req, Res, UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { ApiTokensService } from './api-tokens.service';
import { McpService } from './mcp.service';
import { MCP_ORIGINAL_PATH_HEADER, SANDBOX_TOKEN, mcpResourcePath } from './agent.constants';
import { OAUTH_ISSUER } from '../oauth/oauth.constants';
import { createHash } from 'node:crypto';
import { verifyWebBotAuth } from './web-bot-auth';

/**
 * Agent access: personal API tokens (managed with the session cookie) and
 * the MCP endpoint (authenticated with a bearer token, never the cookie).
 */
@Controller('api/v1')
export class AgentController {
  constructor(
    private readonly tokens: ApiTokensService,
    private readonly mcp: McpService,
  ) {}

  private applyRateLimit(res: Response, key: string) {
    const rl = this.mcp.rateLimiter.check(key);
    res.setHeader('X-RateLimit-Limit', String(rl.limit));
    res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(rl.resetAt / 1000)));
    res.setHeader('RateLimit-Limit', String(rl.limit));
    res.setHeader('RateLimit-Remaining', String(rl.remaining));
    res.setHeader('RateLimit-Reset', String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))));
    res.setHeader('RateLimit-Policy', `${rl.limit};w=60`);
    if (!rl.allowed) res.setHeader('Retry-After', String(rl.retryAfter));
    return rl;
  }

  private setWwwAuthenticate(res: Response, originalPath: string | undefined) {
    res.setHeader(
      'WWW-Authenticate',
      `Bearer resource_metadata="${OAUTH_ISSUER}/.well-known/oauth-protected-resource${mcpResourcePath(originalPath)}"`,
    );
  }

  private rateLimited(res: Response) {
    res.status(429).json({ jsonrpc: '2.0', id: null, error: { code: -32029, message: 'Rate limit exceeded. Retry after the Retry-After interval.' } });
  }

  @Post('agent/tokens')
  async createToken(
    @Req() req: AuthenticatedRequest,
    @Body() body: { name?: string; scopes?: unknown; expiresInDays?: number },
  ) {
    if (!req.user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tokens.create(req.user.id, req.user.familyId, body?.name ?? '', body?.scopes, body?.expiresInDays);
  }

  @Get('agent/tokens')
  async listTokens(@Req() req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tokens.list(req.user.id);
  }

  @Delete('agent/tokens/:id')
  async revokeToken(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    if (!req.user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tokens.revoke(req.user.id, id);
  }

  /** MCP Streamable HTTP endpoint (JSON-RPC 2.0, stateless). */
  @Post('mcp')
  @HttpCode(200)
  async mcpEndpoint(
    @Body() body: unknown,
    @Headers('authorization') authorization: string | undefined,
    @Headers(MCP_ORIGINAL_PATH_HEADER) originalPath: string | undefined,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res() res: Response,
  ) {
    const bearer = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const key = bearer ? createHash('sha256').update(bearer).digest('hex') : 'anonymous';
    const rl = this.applyRateLimit(res, key);
    if (!rl.allowed) { this.rateLimited(res); return; }
    const b = body as { method?: string; params?: { arguments?: Record<string, unknown> } } | null;
    if (idempotencyKey && b?.method === 'tools/call' && b.params?.arguments && !b.params.arguments.idempotencyKey)
      b.params.arguments.idempotencyKey = idempotencyKey;
    const { status, payload } = await this.mcp.handle(body, bearer);
    if (status === 401) this.setWwwAuthenticate(res, originalPath);
    res.status(status).json(payload);
  }

  /**
   * GET on the MCP endpoint: unauthenticated callers get 401 with the
   * RFC 9728 WWW-Authenticate hint; authenticated ones get 405 (stateless
   * Streamable HTTP — there is no SSE stream to open, use POST).
   */
  @Get('mcp')
  async mcpGet(
    @Headers('authorization') authorization: string | undefined,
    @Headers(MCP_ORIGINAL_PATH_HEADER) originalPath: string | undefined,
    @Res() res: Response,
  ) {
    const bearer = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const rl = this.applyRateLimit(res, bearer ? createHash('sha256').update(bearer).digest('hex') : 'anonymous');
    if (!rl.allowed) { this.rateLimited(res); return; }
    const principal = bearer && bearer !== SANDBOX_TOKEN ? await this.tokens.authenticate(bearer) : null;
    if (!bearer || (bearer !== SANDBOX_TOKEN && !principal)) {
      this.setWwwAuthenticate(res, originalPath);
      res.status(401).json({
        jsonrpc: '2.0', id: null,
        error: { code: -32001, message: 'Unauthorized: POST JSON-RPC with Authorization: Bearer <personal API token>. Docs: https://shlanu.com/developers' },
      });
      return;
    }
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      jsonrpc: '2.0', id: null,
      error: { code: -32000, message: 'Method not allowed: this stateless MCP server accepts POST only.' },
    });
  }

  /**
   * Web Bot Auth check: verifies the RFC 9421 signature on this very
   * request against the key published at
   * /.well-known/http-message-signatures-directory. Lets any verifier
   * confirm Shlanu's bot identity end to end.
   */
  @Post('web-bot-auth/verify')
  @HttpCode(200)
  async webBotAuthVerify(@Req() req: AuthenticatedRequest) {
    // Behind the Worker proxy the signed @authority is shlanu.com
    // (x-forwarded-host); direct API calls sign the API host.
    const authorities = [req.headers['x-forwarded-host'], req.headers.host].filter(
      (value): value is string => typeof value === 'string' && value.length > 0,
    );
    const verified = authorities.some((authority) =>
      verifyWebBotAuth({
        method: req.method,
        authority,
        path: '/api/v1/web-bot-auth/verify',
        headers: req.headers,
      }),
    );
    return { data: { verified, signatureAgent: 'https://shlanu.com' } };
  }

  /** Documentation MCP: public docs only, no token, no family data. */
  @Post('docs-mcp')
  @HttpCode(200)
  async docsMcpEndpoint(@Body() body: unknown, @Req() req: AuthenticatedRequest, @Res() res: Response) {
    const forwarded = req.headers['x-forwarded-for'];
    const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() || req.ip || 'unknown';
    const rl = this.applyRateLimit(res, `docs:${ip}`);
    if (!rl.allowed) { this.rateLimited(res); return; }
    const { status, payload } = await this.mcp.handle(body, undefined, true);
    res.status(status).json(payload);
  }
}
