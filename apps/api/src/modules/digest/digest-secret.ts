import { timingSafeEqual } from 'node:crypto';

/**
 * Whether a request may trigger the digest run.
 *
 * The scheduler is a Cloudflare Worker, not a logged-in person, so it presents
 * a shared secret instead of a session. `DIGEST_SECRET` is optional: without it
 * the route stays open, which is safe because the run is naturally guarded —
 * it only does anything at the configured local hour, and never twice for the
 * same person on the same day. Setting it is still recommended, so that a
 * stranger cannot choose the moment.
 */
export const isDigestRequestAuthorized = (provided: string | undefined): boolean => {
  const expected = process.env.DIGEST_SECRET?.trim();

  if (!expected) return false;
  if (!provided) return false;

  const given = Buffer.from(provided);
  const wanted = Buffer.from(expected);

  if (given.length !== wanted.length) return false;

  return timingSafeEqual(given, wanted);
};

/**
 * Stricter variant for scheduler routes that do real work on demand (the
 * periodic Google Calendar sync): unlike the digest, they are not naturally
 * guarded by the clock, so they stay closed until `DIGEST_SECRET` is set on
 * both the API and the Worker.
 */
export const isSchedulerRequestAuthorized = (provided: string | undefined): boolean => {
  if (!process.env.DIGEST_SECRET?.trim()) return false;
  return isDigestRequestAuthorized(provided);
};
