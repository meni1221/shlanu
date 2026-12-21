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

import { handleAsk, isSpaRoute, notFoundResponse } from './agent';
import { errorResponse, isBackendPath, proxy } from './proxy';
import { scheduled } from './scheduled';
import type { Env } from './types';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/ask') {
      return handleAsk(request, url);
    }

    if (!isBackendPath(url.pathname)) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) {
        // auth.md must be Markdown, whatever the asset layer guessed.
        if (url.pathname === '/auth.md') {
          const headers = new Headers(asset.headers);
          headers.set('Content-Type', 'text/markdown; charset=utf-8');
          return new Response(asset.body, { status: asset.status, headers });
        }
        // Agent catalogs must be JSON with CORS, whatever the asset layer guessed.
        if (
          url.pathname === '/.well-known/ard.json' ||
          url.pathname === '/.well-known/ai-catalog.json'
        ) {
          const headers = new Headers(asset.headers);
          headers.set('Content-Type', 'application/json; charset=utf-8');
          headers.set('Access-Control-Allow-Origin', '*');
          return new Response(asset.body, { status: asset.status, headers });
        }
        return asset;
      }
      // Unknown to the static build: SPA-owned routes get the shell,
      // everything else is a real 404 (no soft-404 for agents/crawlers).
      if (isSpaRoute(url.pathname)) {
        return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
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

    return proxy(request, env.API_ORIGIN, url);
  },

  scheduled,
};
