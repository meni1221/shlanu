import { describe, expect, it } from 'vitest';
import {
  createOAuthNonce,
  decryptToken,
  encryptToken,
  hashOAuthNonce,
  oauthNonceMatches,
  signOAuthState,
  verifyOAuthState,
} from './google-calendar.crypto';

const SECRET = 'test-google-client-secret';

describe('Google Calendar token encryption', () => {
  it('round-trips a token and uses a fresh IV each time', () => {
    const first = encryptToken('refresh-token-123', SECRET);
    const second = encryptToken('refresh-token-123', SECRET);

    expect(first).not.toBe(second);
    expect(first).not.toContain('refresh-token-123');
    expect(decryptToken(first, SECRET)).toBe('refresh-token-123');
    expect(decryptToken(second, SECRET)).toBe('refresh-token-123');
  });

  it('rejects the wrong secret, a tampered payload and malformed input', () => {
    const encrypted = encryptToken('access-token', SECRET);
    expect(() => decryptToken(encrypted, 'another-secret')).toThrow();

    const parts = encrypted.split('.');
    const tamperedData = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -2)}${
      parts[2].endsWith('A') ? 'B' : 'A'
    }`;
    expect(() => decryptToken(tamperedData, SECRET)).toThrow();

    expect(() => decryptToken('not-encrypted', SECRET)).toThrow();
  });
});

describe('Google Calendar OAuth state', () => {
  const now = 1_700_000_000_000;

  it('signs and verifies a fresh state', () => {
    const state = signOAuthState(
      { familyId: 'fam-1', userId: 'user-1', exp: now + 60_000, nonceHash: hashOAuthNonce('nonce-1') },
      SECRET
    );

    expect(
      verifyOAuthState(state, SECRET, now)
    ).toEqual({ familyId: 'fam-1', userId: 'user-1', exp: now + 60_000, nonceHash: hashOAuthNonce('nonce-1') });
  });

  it('rejects expired, tampered, wrong-secret and malformed states', () => {
    const state = signOAuthState(
      { familyId: 'fam-1', userId: 'user-1', exp: now + 60_000, nonceHash: hashOAuthNonce('nonce-1') },
      SECRET
    );

    expect(verifyOAuthState(state, SECRET, now + 60_000)).toBeNull();
    expect(verifyOAuthState(state, 'wrong-secret', now)).toBeNull();
    expect(verifyOAuthState(`${state}x`, SECRET, now)).toBeNull();
    expect(verifyOAuthState('', SECRET, now)).toBeNull();
    expect(verifyOAuthState('just-one-part', SECRET, now)).toBeNull();

    const [body, signature] = state.split('.');
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      familyId: string;
      userId: string;
      exp: number;
    };
    const forgedBody = Buffer.from(
      JSON.stringify({ ...decoded, familyId: 'fam-2' }),
      'utf8'
    ).toString('base64url');
    expect(verifyOAuthState(`${forgedBody}.${signature}`, SECRET, now)).toBeNull();
  });

  it('binds the state to the initiating browser nonce', () => {
    const nonce = createOAuthNonce();
    const nonceHash = hashOAuthNonce(nonce);

    expect(nonce).not.toBe(createOAuthNonce());
    expect(oauthNonceMatches(nonce, nonceHash)).toBe(true);
    expect(oauthNonceMatches('another-nonce', nonceHash)).toBe(false);
    expect(oauthNonceMatches(undefined, nonceHash)).toBe(false);
  });
});
