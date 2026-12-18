import { describe, expect, it } from 'vitest';
import { captureRenderError, initSentry } from './sentry';

describe('sentry (no DSN configured)', () => {
  it('initialises as a no-op and never throws when reporting', () => {
    // The test build has no VITE_SENTRY_DSN, which is also the state of any
    // deployment that has not opted in: nothing loads, nothing reports.
    expect(() => initSentry()).not.toThrow();
    expect(() => captureRenderError(new Error('boom'), 'at App')).not.toThrow();
  });
});
