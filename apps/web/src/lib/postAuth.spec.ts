import { describe, expect, it } from 'vitest';
import { postAuthDestination } from './postAuth';

describe('postAuthDestination', () => {
  it('sends a plain sign-in to the dashboard', () => {
    expect(postAuthDestination('')).toBe('/app');
    expect(postAuthDestination('?email=user%40example.com')).toBe('/app');
  });

  it('keeps the invitation token on the way to the approval screen', () => {
    expect(postAuthDestination('?invite=abc123')).toBe('/app/settings?invite=abc123');
  });

  it('re-encodes a token that arrived encoded', () => {
    expect(postAuthDestination('?invite=a%2Fb%3D')).toBe('/app/settings?invite=a%2Fb%3D');
  });

  it('ignores an empty invitation', () => {
    expect(postAuthDestination('?invite=')).toBe('/app');
  });
});
