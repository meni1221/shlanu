/**
 * Error monitoring (Sentry), from the page's side.
 *
 * Entirely opt-in: without `VITE_SENTRY_DSN` at build time nothing is loaded
 * and every function here is a no-op, so local development and any deployment
 * that has not set the variable behave exactly as before. When the DSN is
 * set, the SDK is fetched with a dynamic import — it stays out of the main
 * bundle and is only downloaded by builds that actually report errors.
 *
 * No personal data is sent: every `dataCollection` category is off (the SDK
 * collects several by default), tracing is disabled
 * (errors only, which also keeps the free tier plenty), and the only context
 * attached is the React component stack of a render error.
 */

type SentryModule = typeof import('@sentry/browser');

let sentryPromise: Promise<SentryModule | null> | null = null;

/** Starts error reporting when a DSN was baked into this build; else no-op. */
export const initSentry = (): void => {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn || sentryPromise) {
    return;
  }

  sentryPromise = import('@sentry/browser')
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: import.meta.env.MODE,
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
      return Sentry;
    })
    .catch(() => null);
};

/**
 * Reports a render error the ErrorBoundary caught. Safe to call when Sentry
 * was never configured, and before the SDK chunk has finished loading — the
 * report waits for the same promise `initSentry` started.
 */
export const captureRenderError = (error: Error, componentStack?: string | null): void => {
  void sentryPromise?.then((Sentry) => {
    Sentry?.captureException(error, {
      contexts: { react: { componentStack: componentStack ?? undefined } },
    });
  });
};
