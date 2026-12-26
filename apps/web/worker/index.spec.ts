import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import type { Env } from './types';

const env: Env = {
  ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
};

const fetchWorker = (path: string, init?: RequestInit) =>
  worker.fetch(new Request(`https://shlanu.com${path}`, init), env);

describe('unauthenticated GET/HEAD on the MCP endpoints', () => {
  it.each([
    ['text/html', { Accept: 'text/html' }],
    ['*/*', { Accept: '*/*' }],
    ['missing Accept', {}],
  ])('serves the MCP docs page on /mcp for %s', async (_label, headers) => {
    const res = await fetchWorker('/mcp', { headers });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(await res.text()).toContain('<title>Shlanu MCP server · שלנו</title>');
  });

  it('serves the MCP docs page for HEAD /mcp with a generic Accept', async () => {
    const res = await fetchWorker('/mcp', { method: 'HEAD', headers: { Accept: '*/*' } });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(await res.text()).toBe('');
  });

  it.each([
    ['event-stream Accept', { Accept: 'text/event-stream' }],
    ['JSON Accept', { Accept: 'application/json, text/event-stream' }],
    ['session header', { Accept: '*/*', 'Mcp-Session-Id': 'session-1' }],
    ['protocol version header', { Accept: '*/*', 'MCP-Protocol-Version': '2025-03-26' }],
  ])('keeps the 401 hint on /mcp for protocol-style GET with %s', async (_label, headers) => {
    const res = await fetchWorker('/mcp', { headers });
    expect(res.status).toBe(401);
    expect(res.headers.get('WWW-Authenticate')).toBe(
      'Bearer resource_metadata="https://shlanu.com/.well-known/oauth-protected-resource/mcp"',
    );
  });

  it.each(['text/html', '*/*'])('keeps the 401 hint on /v1/mcp for %s', async (accept) => {
    const res = await fetchWorker('/v1/mcp', { headers: { Accept: accept } });
    expect(res.status).toBe(401);
    expect(res.headers.get('WWW-Authenticate')).toBe(
      'Bearer resource_metadata="https://shlanu.com/.well-known/oauth-protected-resource/v1/mcp"',
    );
  });

  it('leaves POST /mcp to the API instead of answering in the Worker', async () => {
    const res = await fetchWorker('/mcp', { method: 'POST', headers: { Accept: '*/*' } });
    expect(res.status).toBe(503);
  });
});

describe('MCP proxy original-path forwarding', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['/mcp', '/v1/mcp'])('forwards POST %s to the API with its original path', async (path) => {
    const forwarded: Request[] = [];
    vi.stubGlobal('fetch', async (request: Request) => {
      forwarded.push(request);
      return new Response('{}', { status: 401 });
    });
    const apiEnv: Env = { ...env, API_ORIGIN: 'https://api.example.test' };
    const res = await worker.fetch(
      new Request(`https://shlanu.com${path}`, {
        method: 'POST',
        headers: { 'X-Shlanu-Mcp-Path': '/spoofed' },
        body: '{}',
      }),
      apiEnv,
    );
    expect(res.status).toBe(401);
    expect(forwarded).toHaveLength(1);
    expect(new URL(forwarded[0].url).pathname).toBe('/api/v1/mcp');
    expect(forwarded[0].headers.get('X-Shlanu-Mcp-Path')).toBe(path);
  });
});

describe('public API docs reachability', () => {
  it.each(['/developers/', '/docs/', '/api/'])('redirects %s to the canonical page', async (path) => {
    const res = await fetchWorker(path);
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe(path.slice(0, -1));
  });

  it('serves /developers with revalidation cache headers and service-doc links', async () => {
    const res = await fetchWorker('/developers');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
    expect(res.headers.get('Link')).toContain('</docs>; rel="service-doc"');
  });
});
