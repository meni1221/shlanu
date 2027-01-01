import { describe, expect, it } from 'vitest';
import { isSpaRoute } from './agent';

describe('isSpaRoute', () => {
  it('owns every client-side screen, including share and sign-in', () => {
    for (const path of [
      '/',
      '/login',
      '/register',
      '/privacy',
      '/terms',
      '/accessibility',
      '/forgot-password',
      '/reset-password',
      '/app',
      '/app/tasks',
      '/share',
      '/invite/abc123',
      '/caregiver-invite/abc123',
    ]) {
      expect(isSpaRoute(path), path).toBe(true);
    }
  });

  it('leaves unknown paths to the real 404', () => {
    expect(isSpaRoute('/nonexistent')).toBe(false);
    expect(isSpaRoute('/shareevil')).toBe(false);
    expect(isSpaRoute('/caregiver-inviteevil')).toBe(false);
    expect(isSpaRoute('/api/v1/tasks')).toBe(false);
  });
});
