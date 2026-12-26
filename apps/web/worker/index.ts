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
 *
 * The Worker also owns the clock (see `./scheduled`): cron triggers call
 * the API's morning digest every hour, its event reminders every five
 * minutes, its periodic Google Calendar sync every fifteen minutes, and ping
 * the API's health route every ten minutes so the free hosting never gets
 * the fifteen idle minutes it needs to fall asleep.
 *
 * Split by concern: `types` (the Worker bindings), `proxy` (backend
 * forwarding) and `scheduled` (the cron clock). This entry only routes.
 */

import {
  apiCatalogResponse,
  canonicalDocsRedirect,
  handleAsk,
  handleMarkdownTwin,
  httpsRedirect,
  isSpaRoute,
  mcpUnauthorizedResponse,
  serverCardResponse,
  negotiatedRepresentation,
  notFoundResponse,
  trustPageResponse,
  wantsMcpDocsPage,
  withLinkHeaders,
  withStaticDocsFallback,
} from './agent';
import { errorResponse, isBackendPath, proxy } from './proxy';
import { checkRateLimit, rateLimitedResponse, withRateLimitHeaders } from './rateLimit';
import { scheduled } from './scheduled';
import { statsResponse } from './stats';
import { withSecurityHeaders } from './securityHeaders';
import { signatureDirectoryResponse } from './webBotAuth';
import type { Env } from './types';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return withSecurityHeaders(await handleFetch(request, env));
  },

  scheduled,
};


const headOnly = (request: Request, response: Response): Response =>
  request.method === 'HEAD'
    ? new Response(null, { status: response.status, headers: response.headers })
    : response;

const handleFetch = async (request: Request, env: Env): Promise<Response> => {
    const url = new URL(request.url);

    const secure = httpsRedirect(request, url);
    if (secure) return secure;

    if (request.method === 'GET' || request.method === 'HEAD') {
      const canonical = canonicalDocsRedirect(url);
      if (canonical) return canonical;
    }

    if (url.pathname === '/stats.json' && (request.method === 'GET' || request.method === 'HEAD')) {
      const rl = checkRateLimit(`stats:${request.headers.get('CF-Connecting-IP') ?? 'unknown'}`);
      if (!rl.allowed) return rateLimitedResponse(rl);
      return headOnly(request, withRateLimitHeaders(await statsResponse(env), rl));
    }
    if (url.pathname === '/ask') {
      const rl = checkRateLimit(request.headers.get('CF-Connecting-IP') ?? 'unknown');
      if (!rl.allowed) return rateLimitedResponse(rl);
      return withLinkHeaders(withRateLimitHeaders(await handleAsk(request, url), rl), url.pathname);
    }
    if (url.pathname === '/.well-known/http-message-signatures-directory') {
      return signatureDirectoryResponse(request, env.WEB_BOT_AUTH_PRIVATE_JWK);
    }
    if (url.pathname === '/.well-known/api-catalog') {
      return withLinkHeaders(apiCatalogResponse(), url.pathname);
    }
    const markdownTwin = handleMarkdownTwin(url.pathname);
    if (markdownTwin) return markdownTwin;
    // MCP server cards at <server>/server-card (also in the ai-catalog).
    const serverCard = serverCardResponse(url.pathname);
    if (serverCard) return serverCard;
    // Unauthenticated GET/HEAD on the MCP endpoints: 401 + RFC 9728 hint.
    // (Authenticated GETs fall through to the API, which answers 405:
    // stateless Streamable HTTP has no SSE stream to open.)
    if (
      (url.pathname === '/mcp' || url.pathname === '/v1/mcp') &&
      (request.method === 'GET' || request.method === 'HEAD') &&
      !request.headers.get('Authorization')
    ) {
      if (url.pathname === '/mcp' && wantsMcpDocsPage(request)) {
        const page = trustPageResponse('/mcp');
        if (page) return headOnly(request, withLinkHeaders(page, url.pathname));
      }
      const rl = checkRateLimit(`mcp:${request.headers.get('CF-Connecting-IP') ?? 'unknown'}`);
      if (!rl.allowed) return rateLimitedResponse(rl);
      return withLinkHeaders(withRateLimitHeaders(mcpUnauthorizedResponse(url.pathname), rl), url.pathname);
    }
    if (request.method === 'GET' || request.method === 'HEAD') {
      const negotiated = negotiatedRepresentation(request, url.pathname);
      if (negotiated) return headOnly(request, withLinkHeaders(negotiated, url.pathname));
    }
    const trustPage = request.method === 'GET' || request.method === 'HEAD'
      ? trustPageResponse(url.pathname) : null;
    if (trustPage) return headOnly(request, withLinkHeaders(trustPage, url.pathname));

    // OAuth discovery/authorize/token and the auth.md claim ceremony live on
    // the API; they must win over any static asset with the same name.
    const oauthPath =
      url.pathname.startsWith('/.well-known/oauth-') ||
      url.pathname === '/.well-known/openid-configuration' ||
      url.pathname.startsWith('/oauth/') ||
      url.pathname.startsWith('/agent/');
    if (!oauthPath && !isBackendPath(url.pathname)) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) {
        // auth.md and skill.md must be Markdown, whatever the asset layer guessed.
        if (url.pathname === '/auth.md' || url.pathname === '/skill.md') {
          const headers = new Headers(asset.headers);
          headers.set('Content-Type', 'text/markdown; charset=utf-8');
          headers.set('Access-Control-Allow-Origin', '*');
          return new Response(asset.body, { status: asset.status, headers });
        }
        if (url.pathname === '/agents.txt') {
          const headers = new Headers(asset.headers);
          headers.set('Content-Type', 'text/plain; charset=utf-8');
          headers.set('Access-Control-Allow-Origin', '*');
          return new Response(asset.body, { status: asset.status, headers });
        }
        // Agent catalogs must be JSON with CORS, whatever the asset layer guessed.
        if (
          url.pathname === '/.well-known/ard.json' ||
          url.pathname === '/.well-known/ai-catalog.json' ||
          url.pathname === '/.well-known/agent-card.json' ||
          url.pathname === '/.well-known/agent-skills/index.json' ||
          url.pathname === '/.well-known/oauth-protected-resource' ||
          url.pathname === '/.well-known/mcp/server-card.json' ||
          url.pathname === '/.well-known/mcp/docs-server-card.json' ||
          url.pathname === '/.well-known/webmcp.json'
        ) {
          const headers = new Headers(asset.headers);
          headers.set('Content-Type', 'application/json; charset=utf-8');
          headers.set('Access-Control-Allow-Origin', '*');
          return new Response(asset.body, { status: asset.status, headers });
        }
        const contentType = asset.headers.get('Content-Type') ?? '';
        return contentType.includes('text/html') || url.pathname === '/openapi.json'
          ? withLinkHeaders(asset, url.pathname)
          : asset;
      }
      // Unknown to the static build: SPA-owned routes get the shell,
      // everything else is a real 404 (no soft-404 for agents/crawlers).
      if (isSpaRoute(url.pathname)) {
        // Fetch the shell as `/`, not `/index.html`: the asset layer
        // canonicalizes `/index.html` with a 307 to `/`, and returning that
        // redirect would bounce every direct SPA navigation (a shared
        // `/share?text=…` link included) to the home page, losing the path
        // and query. `/` serves the same shell with a 200.
        const shell = await env.ASSETS.fetch(new Request(new URL('/', url), request));
        return withLinkHeaders(shell, url.pathname);
      }
      return notFoundResponse(request, url.pathname);
    }

    if (!env.API_ORIGIN) {
      return errorResponse(
        503,
        'API_ORIGIN_MISSING',
        'שירות ה-API עדיין לא הוגדר בסביבה הזו. יש להגדיר את משתנה API_ORIGIN ב-Worker.',
      );
    }

    const proxied = await proxy(request, env.API_ORIGIN, url);
    // Swagger UI at /api/docs is a JavaScript shell; give no-JS readers the
    // static summary with links to the full documentation (see agent.ts).
    if (
      url.pathname === '/api/docs' &&
      request.method === 'GET' &&
      proxied.status === 200 &&
      (proxied.headers.get('Content-Type') ?? '').includes('text/html')
    ) {
      const headers = new Headers(proxied.headers);
      headers.delete('Content-Length');
      headers.delete('Content-Encoding');
      return new Response(withStaticDocsFallback(await proxied.text()), {
        status: proxied.status,
        headers,
      });
    }
    return proxied;
  };
