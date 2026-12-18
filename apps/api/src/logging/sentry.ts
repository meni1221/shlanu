import * as Sentry from '@sentry/node';

/**
 * Error monitoring (Sentry), from the server's side.
 *
 * Entirely opt-in: without `SENTRY_DSN` in the environment nothing is
 * initialised and `captureServerError` is a no-op, so local development and
 * any deployment that has not set the variable behave exactly as before.
 *
 * No personal data is sent: every `dataCollection` category is off (the SDK
 * collects several by default — request bodies, headers, user identity),
 * tracing is disabled (errors only, which also keeps the free tier plenty),
 * and the exception filter only forwards
 * unexpected failures — expected 4xx answers are not errors worth paging on.
 */

let enabled = false;

/** Starts error reporting when a DSN is configured; otherwise a no-op. */
export const initSentry = (): void => {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || enabled) {
    return;
  }

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? 'development',
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
  });
  enabled = true;
};

/** Reports an unexpected server failure. Safe when Sentry is not configured. */
export const captureServerError = (error: unknown): void => {
  if (enabled) {
    Sentry.captureException(error);
  }
};
