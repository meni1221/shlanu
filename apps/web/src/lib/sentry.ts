/**
 * Error monitoring, from the page's side.
 *
 * Two layers. Always on, with no account and no third party: a render error
 * is counted on our own server by class name and allowlisted page only —
 * never a message, stack, user or URL (see the API's modules/errors).
 * Entirely opt-in on top: Sentry, only when `VITE_SENTRY_DSN` was set at
 * build time; then the SDK is fetched with a dynamic import, stays out of
 * the main bundle, and every `dataCollection` category is off (the SDK
 * collects several by default), tracing is disabled, and the only context
 * attached is the React component stack of a render error.
 */

import { analyticsPageForPath } from './analytics';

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
 * Reports a render error the ErrorBoundary caught: counted anonymously on
 * our own server, and sent to Sentry too when it was configured. Safe to
 * call before the SDK chunk has finished loading — the Sentry report waits
 * for the same promise `initSentry` started.
 */
export const captureRenderError = (error: Error, componentStack?: string | null): void => {
  // Fire and forget, like the page-view count: reporting must never break
  // the error screen itself. Only the class name and the counted page name
  // leave the browser.
  void fetch('/api/v1/errors/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: error.name,
      page:
        (typeof window !== 'undefined'
          ? analyticsPageForPath(window.location.pathname)
          : null) ?? 'page_other',
    }),
    keepalive: true,
  }).catch(() => undefined);

  void sentryPromise?.then((Sentry) => {
    Sentry?.captureException(error, {
      contexts: { react: { componentStack: componentStack ?? undefined } },
    });
  });
};
