import { describe, expect, it } from 'vitest';
import { withSecurityHeaders } from './securityHeaders';

describe('withSecurityHeaders', () => {
  it('adds the baseline security headers to a bare response', () => {
    const res = withSecurityHeaders(new Response('ok'));
    expect(res.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('Permissions-Policy')).toContain('camera=()');
  });

  it('never overwrites stricter headers set by the API', () => {
    const api = new Response('{}', {
      headers: {
        'Content-Security-Policy': "default-src 'self'",
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
      },
    });
    const res = withSecurityHeaders(api);
    expect(res.headers.get('Content-Security-Policy')).toBe("default-src 'self'");
    expect(res.headers.get('Strict-Transport-Security')).toContain('preload');
  });

  it('preserves status and body', async () => {
    const res = withSecurityHeaders(new Response('nope', { status: 404 }));
    expect(res.status).toBe(404);
    await expect(res.text()).resolves.toBe('nope');
  });
});
