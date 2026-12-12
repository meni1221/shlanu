/**
 * Cloudflare Worker in front of the Shlanu web app.
 *
 * Everything that is not an API call is served from the static build in
 * `./dist`. `/api/*` and `/socket.io/*` are forwarded to the NestJS service,
 * so the browser keeps talking to one origin: the `session` cookie stays
 * first-party, and the CSRF origin check keeps matching.
 *
 * `API_ORIGIN` is set per environment (`wrangler secret put API_ORIGIN` or
 * `vars` in `wrangler.jsonc`). When it is missing, the API paths answer 503
 * with a readable message instead of failing as a network error.
 */

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  API_ORIGIN?: string;
}

const isBackendPath = (pathname: string): boolean =>
  pathname === '/health' ||
  pathname === '/api' ||
  pathname.startsWith('/api/') ||
  pathname === '/socket.io' ||
  pathname.startsWith('/socket.io/');

const errorResponse = (status: number, code: string, message: string): Response =>
  new Response(JSON.stringify({ statusCode: status, error: { code, message } }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });

const proxy = (request: Request, apiOrigin: string, requestUrl: URL): Promise<Response> => {
  const target = new URL(requestUrl.pathname + requestUrl.search, apiOrigin);

  // `new Request(target, request)` carries the method, headers and body over,
  // including the `Upgrade` handshake that Socket.IO needs. Sec-WebSocket-*
  // headers are left to the runtime.
  const forwarded = new Request(target, request);
  forwarded.headers.set('X-Forwarded-Host', requestUrl.host);
  forwarded.headers.set('X-Forwarded-Proto', requestUrl.protocol.replace(':', ''));

  return fetch(forwarded);
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (!isBackendPath(url.pathname)) {
      return env.ASSETS.fetch(request);
    }

    if (!env.API_ORIGIN) {
      return errorResponse(
        503,
        'API_ORIGIN_MISSING',
        'שירות ה-API עדיין לא הוגדר בסביבה הזו. יש להגדיר את משתנה API_ORIGIN ב-Worker.'
      );
    }

    return proxy(request, env.API_ORIGIN, url);
  },
};
