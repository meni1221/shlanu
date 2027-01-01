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

  it('keeps the caregiver token on the way to its approval screen', () => {
    expect(postAuthDestination('?caregiver=abc123')).toBe('/caregiver-invite/abc123');
  });

  it('re-encodes a token that arrived encoded', () => {
    expect(postAuthDestination('?invite=a%2Fb%3D')).toBe('/app/settings?invite=a%2Fb%3D');
  });

  it('returns to the OAuth consent screen after sign-in', () => {
    const back = '/oauth/authorize?client_id=x&response_type=code';
    expect(postAuthDestination(`?oauth=${encodeURIComponent(back)}`)).toBe(back);
    expect(postAuthDestination('?oauth=%2Fagent%2Fclaim%3Fuser_code%3D123456')).toBe(
      '/agent/claim?user_code=123456'
    );
  });

  it('never honours an arbitrary oauth redirect target', () => {
    expect(postAuthDestination('?oauth=https%3A%2F%2Fevil.example')).toBe('/app');
    expect(postAuthDestination('?oauth=%2F%2Fevil.example')).toBe('/app');
  });

  it('returns to the share screen with the shared text after sign-in', () => {
    const back = '/share?text=' + encodeURIComponent('לקנות חלב');
    expect(postAuthDestination(`?share=${encodeURIComponent(back)}`)).toBe(back);
  });

  it('never honours an arbitrary share redirect target', () => {
    expect(postAuthDestination('?share=https%3A%2F%2Fevil.example')).toBe('/app');
    expect(postAuthDestination('?share=%2F%2Fevil.example')).toBe('/app');
    expect(postAuthDestination('?share=%2Fshareevil')).toBe('/app');
  });

  it('ignores an empty invitation', () => {
    expect(postAuthDestination('?invite=')).toBe('/app');
  });
});
