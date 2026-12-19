import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureRenderError, initSentry } from './sentry';

describe('error monitoring (no Sentry DSN configured)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('initialises Sentry as a no-op', () => {
    // The test build has no VITE_SENTRY_DSN, which is also the state of any
    // deployment that has not opted in: the SDK never loads.
    expect(() => initSentry()).not.toThrow();
  });

  it('still counts the error on our own server, name and page only', () => {
    const fetchMock = vi.fn().mockResolvedValue({});
    vi.stubGlobal('fetch', fetchMock);

    expect(() => captureRenderError(new TypeError('boom with a name in it'), 'at App')).not.toThrow();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/errors/report',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'TypeError', page: 'page_other' }),
      })
    );
  });
});
