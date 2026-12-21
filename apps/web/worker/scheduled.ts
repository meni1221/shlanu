import type { Env, ExecutionContext, ScheduledEvent } from './types';
import { webBotAuthHeaders } from './webBotAuth';

/**
 * Asks the API to run one of its scheduled jobs.
 *
 * The scheduler lives here rather than inside the API because the API's free
 * hosting sleeps when nobody is using it, and a timer inside a sleeping process
 * is not a timer. This Worker is always up, so it is the clock.
 *
 * The digest is called once an hour, and the API decides: it only sends to
 * families whose local clock is at the digest hour, and never twice on the
 * same day. That is also why the route is safe to leave reachable when
 * `DIGEST_SECRET` is unset.
 */
const triggerScheduled = async (env: Env, path: string): Promise<string> => {
  if (!env.API_ORIGIN) return 'skipped: API_ORIGIN is not set';

  try {
    const target = new URL(path, env.API_ORIGIN);
    // Identify this bot cryptographically (Web Bot Auth) when the signing
    // key is configured; the digest secret stays the API's gate.
    const botHeaders = env.WEB_BOT_AUTH_PRIVATE_JWK
      ? await webBotAuthHeaders(env.WEB_BOT_AUTH_PRIVATE_JWK, 'POST', target)
      : {};
    const response = await fetch(target, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(env.DIGEST_SECRET ? { 'x-digest-secret': env.DIGEST_SECRET } : {}),
        ...botHeaders,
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

export const scheduled = async (
  event: ScheduledEvent,
  env: Env,
  ctx: ExecutionContext,
): Promise<void> => {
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
    }),
  );
};
