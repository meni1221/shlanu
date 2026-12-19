import { z } from 'zod';
import type { LogLevel } from '@nestjs/common';

/**
 * The environment the API actually reads.
 *
 * Deliberately small: a key belongs here when some code reads it. The examples
 * used to list SMTP settings, cookie flags and feature toggles that nothing
 * touched, which made a deployment look configured when it was not.
 *
 * A missing or malformed value stops the process on boot, with the name of the
 * key in the message — a server that starts and then fails every database query
 * is harder to diagnose than one that refuses to start.
 */
/**
 * An optional key, where an empty value means "not set".
 *
 * Docker Compose interpolates a missing variable to an empty string, and
 * `SMTP_HOST=` must mean "there is no mail server", not "the mail server is a
 * server with no name".
 */
const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional()
);

const optionalNumber = (fallback: number, min: number, max: number) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.coerce.number().int().min(min).max(max).default(fallback)
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),

  DATABASE_URL: z
    .string()
    .min(1, 'is required')
    .refine(
      (value) => /^postgres(ql)?:\/\//.test(value),
      'must be a postgresql:// connection string'
    ),

  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  // Optional: extra origins the web app is also served from (www, a legacy
  // hostname), comma-separated. CORS, CSRF and realtime accept these next to
  // FRONTEND_URL; links in mail still point at FRONTEND_URL only.
  FRONTEND_ORIGINS: optionalString,
  API_URL: z.string().url().default('http://localhost:3001'),

  // Optional: without it the API refuses `POST /auth/google` with a 503 and the
  // web app hides the button. The value is public (it ships in the page), but
  // the server needs its own copy to verify the token's audience.
  GOOGLE_CLIENT_ID: optionalString,

  // Optional: Google Calendar sync. Without the client secret the calendar
  // screen reports the connection as unavailable and the OAuth routes answer
  // 503 instead of sending people to a broken Google consent screen.
  GOOGLE_CLIENT_SECRET: optionalString,
  GOOGLE_CALENDAR_REDIRECT_URI: optionalString,

  // Optional: Web Push. The pair is generated once (`npx web-push
  // generate-vapid-keys`) and every environment has its own. Without it the
  // settings screen hides the switch and `POST /push/subscribe` still stores
  // nothing useful, so the feature reports itself as off instead of failing.
  VAPID_PUBLIC_KEY: optionalString,
  VAPID_PRIVATE_KEY: optionalString,
  VAPID_SUBJECT: optionalString,

  // Optional: the morning digest. `DIGEST_HOUR` is the local hour the summary
  // is aimed at; `DIGEST_SECRET` is the header the scheduler presents. Without
  // the secret the route stays open, which is harmless — a run is limited to
  // that local hour and to one message per person per day.
  DIGEST_HOUR: optionalNumber(7, 0, 23),
  DIGEST_SECRET: optionalString,

  // Optional: Sentry error monitoring. Without it nothing is reported and the
  // API behaves exactly as before; with it, unexpected (5xx) failures are sent
  // to the Sentry project the DSN belongs to (see logging/sentry.ts).
  SENTRY_DSN: optionalString,

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(20),

  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug', 'verbose']).default('info'),
  LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),

  // Optional: an installation without a mail server must still boot. When these
  // are absent the app says so at startup, and in production a password reset
  // is refused loudly rather than silently doing nothing.
  RESEND_API_KEY: optionalString,
  MAIL_FROM: optionalString.default('שלנו <no-reply@shlanu.app>'),
  SMTP_HOST: optionalString,
  SMTP_PORT: optionalNumber(587, 1, 65535),
  SMTP_SECURE: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.enum(['true', 'false']).default('false')
  ),
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  SMTP_FROM: optionalString.default('שלנו <no-reply@shlanu.app>'),
}).superRefine((value, context) => {
  // A typo in the extra-origins list would silently drop that address from
  // CORS/CSRF; refuse to boot and name the key instead.
  const badOrigin = (value.FRONTEND_ORIGINS ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .find((entry) => {
      try {
        return new URL(entry).origin === 'null';
      } catch {
        return true;
      }
    });
  if (badOrigin) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['FRONTEND_ORIGINS'],
      message: `every comma-separated entry must be a URL, got "${badOrigin}"`,
    });
  }

  // A username without a password (or the other way round) is a half-configured
  // server that would fail on the first reset instead of on boot.
  if (Boolean(value.SMTP_USER) !== Boolean(value.SMTP_PASS)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['SMTP_USER'],
      message: 'SMTP_USER and SMTP_PASS have to be set together',
    });
  }

  // Half a key pair cannot sign anything; better to say so at boot than to
  // discover it when the first notification is silently not delivered.
  if (Boolean(value.VAPID_PUBLIC_KEY) !== Boolean(value.VAPID_PRIVATE_KEY)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['VAPID_PUBLIC_KEY'],
      message: 'VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY have to be set together',
    });
  }
});

/**
 * `ConfigModule.validate` hook. Returns the original environment with the
 * parsed values laid over it, so variables the schema does not know about
 * (`PATH`, `HOME`, a cloud provider's own) survive untouched.
 */
export const validateEnv = (config: Record<string, unknown>): Record<string, unknown> => {
  const parsed = envSchema.safeParse(config);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment — ${problems}`);
  }

  return { ...config, ...parsed.data };
};

/**
 * Nest's five levels, mapped from the one word a deployment sets. `info` is the
 * default because that is what the app printed before the knob existed.
 */
const LOG_LEVELS: Record<string, LogLevel[]> = {
  error: ['fatal', 'error'],
  warn: ['fatal', 'error', 'warn'],
  info: ['fatal', 'error', 'warn', 'log'],
  debug: ['fatal', 'error', 'warn', 'log', 'debug'],
  verbose: ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'],
};

export const loggerLevels = (): LogLevel[] =>
  LOG_LEVELS[process.env.LOG_LEVEL ?? 'info'] ?? LOG_LEVELS.info;
