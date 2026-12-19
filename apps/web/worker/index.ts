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
 * The Worker also owns the clock (see `scheduled` below): cron triggers call
 * the API's morning digest every hour, its event reminders every five
 * minutes, its periodic Google Calendar sync every fifteen minutes, and ping
 * the API's health route every ten minutes so the free hosting never gets
 * the fifteen idle minutes it needs to fall asleep.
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

/**
 * The keep-alive cron expression from `wrangler.jsonc`. The other registered
 * cron, `0 * * * *`, is the hourly digest and needs no name here: it is the
 * fallback in `scheduled`.
 */
const KEEP_ALIVE_CRON = '*/10 * * * *';

/**
 * Keeps the API awake.
 *
 * The API runs on Render's free tier, which spins the service down after
 * fifteen minutes without traffic; the next visitor then waits about a minute
 * for it to wake. A health ping every ten minutes means that idle window
 * never opens, so the first real request is answered by a warm process.
 *
 * The free tier allows 750 instance hours a month and one always-on service
 * uses about 730, so this fits as long as it stays the only free web service
 * on the account. If a second one is added, revisit this ping.
 */
const pingHealth = async (env: Env): Promise<string> => {
  if (!env.API_ORIGIN) return 'skipped: API_ORIGIN is not set';

  const startedAt = Date.now();
  try {
    const response = await fetch(new URL('/health', env.API_ORIGIN));
    // Drain the body so the connection closes cleanly.
    await response.text();
    return `${response.status} in ${Date.now() - startedAt}ms`;
  } catch (error) {
    // A failed ping is logged, not thrown: the next tick ten minutes later
    // tries again, and a real visitor's request would wake the API anyway.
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
    // Four crons share this handler; the expression that fired says which
    // job runs. Anything unrecognized falls back to the digest, the oldest.
    const jobs: Record<string, { label: string; run: () => Promise<string> }> = {
      '*/5 * * * *': {
        label: 'event reminders',
        run: () => triggerScheduled(env, '/api/v1/calendar/reminders/run'),
      },
      '*/15 * * * *': {
        label: 'google calendar sync',
        run: () => triggerScheduled(env, '/api/v1/calendar/google/sync/run'),
      },
      [KEEP_ALIVE_CRON]: { label: 'keep-alive ping', run: () => pingHealth(env) },
    };
    const job = jobs[event.cron] ?? {
      label: 'digest + monthly summary run',
      // The monthly summary rides the hourly tick: the API only acts on the
      // 1st of the month at the digest hour, so the other 743 calls a month
      // are cheap no-ops, and no extra cron trigger is needed.
      run: async () => {
        const digest = await triggerScheduled(env, '/api/v1/digest/run');
        const monthly = await triggerScheduled(env, '/api/v1/budget/monthly-summary/run');
        return `digest ${digest} | monthly ${monthly}`;
      },
    };

    // `waitUntil` keeps the Worker alive until the fetch settles, so a slow
    // cold start on the API does not cut the request off.
    ctx.waitUntil(
      job.run().then((outcome) => {
        // The cron log is the only place a scheduled run is visible, and there
        // is no console object other than the Worker's own.
        // eslint-disable-next-line no-console
        console.log(`${job.label}: ${outcome}`);
      })
    );
  },
};
