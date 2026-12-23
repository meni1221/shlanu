/** Endpoints, scopes, timing and user-facing texts for Google Calendar sync. */

export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
export const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars';
export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.events openid email';
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

export const STATE_TTL_MS = 10 * 60 * 1000;
export const STATE_NONCE_COOKIE = 'gcal_oauth_nonce';
export const REQUEST_TIMEOUT_MS = 15_000;
export const REQUEST_RETRY_MS = 1000;
export const SYNC_PAST_DAYS = 180;
export const SYNC_FUTURE_DAYS = 365;

/**
 * How stale a connection may get before the periodic run syncs it. The
 * Worker ticks every fifteen minutes; a slightly shorter window keeps a
 * connection from skipping a tick just because the last manual sync landed
 * a minute after the previous one.
 */
export const PERIODIC_SYNC_STALE_MS = 10 * 60_000;

/** Cap per run, so one tick stays short however many families connect. */
export const PERIODIC_SYNC_BATCH = 50;

export const GOOGLE_PRIMARY_CALENDAR_ID = 'primary';
export const GOOGLE_DEFAULT_TOKEN_TTL_SECONDS = 3600;
export const GOOGLE_TOKEN_REFRESH_MARGIN_MS = 60_000;
export const GOOGLE_SYNC_PAGE_SIZE = '250';
export const GOOGLE_PUSH_BATCH = 500;
export const GOOGLE_DEFAULT_TIME_ZONE = 'Asia/Jerusalem';
export const GOOGLE_UNTITLED_EVENT_TITLE = 'אירוע מ-Google';

export const GOOGLE_MESSAGES = {
  notConfigured: 'חיבור ליומן Google אינו מוגדר בשרת',
  signInNotConfigured: 'התחברות עם Google אינה מוגדרת בשרת',
  notConnected: 'יומן Google אינו מחובר',
  syncFailed: 'סנכרון יומן Google נכשל',
  connectionExpired: 'החיבור ליומן Google פג — יש לחבר מחדש',
  ownerOnly: 'רק בעל/ת המשפחה יכול/ה לחבר את יומן Google',
} as const;
