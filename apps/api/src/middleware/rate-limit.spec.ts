import { describe, expect, it } from 'vitest';
import { isStrictRateLimitPath } from './rate-limit.middleware';

describe('strict rate limit paths', () => {
  it('covers credential, token and claim endpoints', () => {
    for (const path of [
      '/api/v1/auth/login',
      '/api/v1/auth/google/code',
      '/api/v1/settings/password',
      '/api/v1/families/invitations/accept',
      '/api/v1/agent/tokens',
      '/oauth/token',
      '/oauth/register',
      '/agent/identity/claim',
    ]) {
      expect(isStrictRateLimitPath('POST', path)).toBe(true);
    }
  });

  it('leaves ordinary reads and writes on the general limit', () => {
    expect(isStrictRateLimitPath('GET', '/api/v1/auth/login')).toBe(false);
    expect(isStrictRateLimitPath('POST', '/api/v1/tasks')).toBe(false);
    expect(isStrictRateLimitPath('POST', '/api/v1/auth/login/extra')).toBe(false);
  });
});
