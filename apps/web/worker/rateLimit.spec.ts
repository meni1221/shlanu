import { describe, expect, it } from 'vitest';
import { checkRateLimit, rateLimitedResponse, withRateLimitHeaders } from './rateLimit';

describe('worker rate limit', () => {
  it('allows up to the limit then blocks with Retry-After', () => {
    const key = `test-${Date.now()}`;
    let rl = checkRateLimit(key, 1_000_000);
    for (let i = 1; i < 60; i++) rl = checkRateLimit(key, 1_000_000);
    expect(rl.allowed).toBe(true);
    expect(rl.remaining).toBe(0);
    rl = checkRateLimit(key, 1_000_000);
    expect(rl.allowed).toBe(false);
    const res = rateLimitedResponse(rl);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
    expect(res.headers.get('RateLimit-Limit')).toBe('60');
  });

  it('attaches RFC headers to normal responses', () => {
    const rl = checkRateLimit(`ok-${Date.now()}`, 2_000_000);
    const res = withRateLimitHeaders(new Response('{}'), rl);
    expect(res.headers.get('RateLimit-Remaining')).toBe('59');
    expect(res.headers.get('RateLimit-Policy')).toBe('60;w=60');
    expect(res.headers.get('Retry-After')).toBeNull();
  });
});
