import { describe, expect, it, vi } from 'vitest';
import type { Response } from 'express';
import { AgentController } from './agent.controller';
import { OAUTH_ISSUER } from '../oauth/oauth.constants';

const expectedHint = (path: string): string =>
  `Bearer resource_metadata="${OAUTH_ISSUER}/.well-known/oauth-protected-resource${path}"`;

const mockResponse = () => {
  const headers = new Map<string, string>();
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    setHeader: vi.fn((name: string, value: string) => headers.set(name, value)),
    status: vi.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      res.body = payload;
      return res;
    }),
  };
  return { res: res as unknown as Response, headers, state: res };
};

const controller = (): AgentController => {
  const tokens = { authenticate: vi.fn(async () => null) };
  const mcp = {
    rateLimiter: {
      check: () => ({
        allowed: true,
        limit: 120,
        remaining: 119,
        resetAt: Date.now() + 60_000,
        retryAfter: 0,
      }),
    },
    handle: vi.fn(async () => ({ status: 401, payload: { error: 'unauthorized' } })),
  };
  return new AgentController(tokens as never, mcp as never);
};

describe('MCP 401 WWW-Authenticate hint', () => {
  it.each(['/mcp', '/v1/mcp'])('POST via %s points at its own metadata document', async (path) => {
    const { res, headers, state } = mockResponse();
    await controller().mcpEndpoint({}, undefined, path, undefined, res);
    expect(state.statusCode).toBe(401);
    expect(headers.get('WWW-Authenticate')).toBe(expectedHint(path));
  });

  it('POST without a forwarded path defaults to the canonical /v1/mcp document', async () => {
    const { res, headers } = mockResponse();
    await controller().mcpEndpoint({}, undefined, undefined, undefined, res);
    expect(headers.get('WWW-Authenticate')).toBe(expectedHint('/v1/mcp'));
  });

  it.each(['/mcp', '/v1/mcp'])('unauthenticated GET via %s points at its own metadata document', async (path) => {
    const { res, headers, state } = mockResponse();
    await controller().mcpGet(undefined, path, res);
    expect(state.statusCode).toBe(401);
    expect(headers.get('WWW-Authenticate')).toBe(expectedHint(path));
  });
});
