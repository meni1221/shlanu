import {
  Body, Controller, Delete, Get, Headers, HttpCode, Param, Post, Req, Res, UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { ApiTokensService } from './api-tokens.service';
import { McpService } from './mcp.service';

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
    @Res() res: Response,
  ) {
    const bearer = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const { status, payload } = await this.mcp.handle(body, bearer);
    if (status === 401) {
      res.setHeader(
        'WWW-Authenticate',
        'Bearer resource_metadata="https://shlanu.com/.well-known/oauth-protected-resource"',
      );
    }
    res.status(status).json(payload);
  }
}
