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
 * The Worker also owns the clock: a cron trigger calls the API's morning digest
 * every hour and its event reminders every five minutes (see `scheduled`).
 */

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  API_ORIGIN?: string;
  /** The same value as the API's `DIGEST_SECRET`, when one is set there. */
  DIGEST_SECRET?: string;
}

/** The arguments of a scheduled event, without pulling in the Workers types. */
interface ScheduledEvent {
  scheduledTime: number;
  cron: string;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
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

/**
 * Asks the API to send the morning digest.
 *
 * The scheduler lives here rather than inside the API because the API's free
 * hosting sleeps when nobody is using it, and a timer inside a sleeping process
 * is not a timer. This Worker is always up, so it is the clock.
 *
 * One call an hour, and the API decides: it only sends to families whose local
 * clock is at the digest hour, and never twice on the same day. That is also
 * why the route is safe to leave reachable when `DIGEST_SECRET` is unset.
 */
const triggerScheduled = async (env: Env, path: string): Promise<string> => {
  if (!env.API_ORIGIN) return 'skipped: API_ORIGIN is not set';

  try {
    const response = await fetch(new URL(path, env.API_ORIGIN), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(env.DIGEST_SECRET ? { 'x-digest-secret': env.DIGEST_SECRET } : {}),
      },
      body: '{}',
    });

    const body = await response.text();
    return `${response.status} ${body.slice(0, 300)}`;
  } catch (error) {
    // A sleeping or unreachable API must not leave an unhandled rejection; the
    // next hour's tick tries again, which is the whole point of a clock.
    return `failed: ${error instanceof Error ? error.message : 'unknown error'}`;
  }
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

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    // The hourly tick is the morning digest; the five-minute tick sends event
    // reminders that fell due. Both are safe to repeat: the API dedupes.
    const path =
      event.cron === '0 * * * *' ? '/api/v1/digest/run' : '/api/v1/calendar/reminders/run';
    // `waitUntil` keeps the Worker alive until the fetch settles, so a slow
    // cold start on the API does not cut the request off.
    ctx.waitUntil(
      triggerScheduled(env, path).then((outcome) => {
        // The cron log is the only place a scheduled run is visible, and there
        // is no console object other than the Worker's own.
        // eslint-disable-next-line no-console
        console.log(`${path}: ${outcome}`);
      })
    );
  },
};
