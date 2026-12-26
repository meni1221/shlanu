export const MCP_ORIGINAL_PATH_HEADER = 'X-Shlanu-Mcp-Path';

export const isBackendPath = (pathname: string): boolean =>
  pathname === '/health' ||
  pathname.startsWith('/.well-known/oauth-') ||
  pathname === '/.well-known/openid-configuration' ||
  pathname.startsWith('/oauth/') ||
  pathname === '/agent/identity' ||
  pathname === '/agent/identity/claim' ||
  pathname === '/agent/claim' ||
  pathname === '/mcp' ||
  pathname === '/v1/mcp' ||
  pathname === '/docs-mcp' ||
  pathname === '/api' ||
  pathname.startsWith('/api/') ||
  pathname === '/socket.io' ||
  pathname.startsWith('/socket.io/');

export const errorResponse = (status: number, code: string, message: string): Response =>
  new Response(JSON.stringify({ statusCode: status, error: { code, message } }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });

export const proxy = (request: Request, apiOrigin: string, requestUrl: URL): Promise<Response> => {
  const path = requestUrl.pathname === '/mcp' || requestUrl.pathname === '/v1/mcp' ? '/api/v1/mcp'
    : requestUrl.pathname === '/docs-mcp' ? '/api/v1/docs-mcp' : requestUrl.pathname;
  const target = new URL(path + requestUrl.search, apiOrigin);

  // `new Request(target, request)` carries the method, headers and body over,
  // including the `Upgrade` handshake that Socket.IO needs. Sec-WebSocket-*
  // headers are left to the runtime.
  const forwarded = new Request(target, request);
  if (requestUrl.pathname === '/mcp' || requestUrl.pathname === '/v1/mcp') {
    forwarded.headers.set(MCP_ORIGINAL_PATH_HEADER, requestUrl.pathname);
  } else {
    forwarded.headers.delete(MCP_ORIGINAL_PATH_HEADER);
  }
  forwarded.headers.set('X-Forwarded-Host', requestUrl.host);
  forwarded.headers.set('X-Forwarded-Proto', requestUrl.protocol.replace(':', ''));

  return fetch(forwarded);
};
