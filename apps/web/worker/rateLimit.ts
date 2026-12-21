/**
 * Real per-IP rate limiting for the public agent endpoints the Worker
 * serves itself (currently /ask). Fixed window, in-isolate counters:
 * Cloudflare may run several isolates, so the effective limit is per
 * isolate — still a genuine throttle with honest headers, and the API
 * behind the proxy enforces its own limits for everything else.
 */

const WINDOW_MS = 60_000;
const LIMIT = 60;

const buckets = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the window resets. */
  resetSeconds: number;
}

export const checkRateLimit = (key: string, now = Date.now()): RateLimitResult => {
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, bucket);
    if (buckets.size > 10_000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= LIMIT,
    limit: LIMIT,
    remaining: Math.max(0, LIMIT - bucket.count),
    resetSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
};

/** Attach RFC RateLimit headers (plus X- mirrors) to a response. */
export const withRateLimitHeaders = (response: Response, rl: RateLimitResult): Response => {
  const headers = new Headers(response.headers);
  headers.set('RateLimit-Limit', String(rl.limit));
  headers.set('RateLimit-Remaining', String(rl.remaining));
  headers.set('RateLimit-Reset', String(rl.resetSeconds));
  headers.set('RateLimit-Policy', `${rl.limit};w=${WINDOW_MS / 1000}`);
  headers.set('X-RateLimit-Limit', String(rl.limit));
  headers.set('X-RateLimit-Remaining', String(rl.remaining));
  headers.set('X-RateLimit-Reset', String(rl.resetSeconds));
  if (!rl.allowed) headers.set('Retry-After', String(rl.resetSeconds));
  return new Response(response.body, { status: response.status, headers });
};

export const rateLimitedResponse = (rl: RateLimitResult): Response =>
  withRateLimitHeaders(
    new Response(
      JSON.stringify({
        error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded. Retry after the Retry-After interval.' },
      }),
      { status: 429, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    ),
    rl,
  );
