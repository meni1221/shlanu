import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PIN_RESET_WINDOW_MS,
  clearLock,
  completePinResetAfterSignIn,
  disableBiometric,
  fromBase64Url,
  hashPin,
  isBiometricEnabled,
  isLockEnabled,
  isValidPin,
  readLock,
  requestPinReset,
  setPin,
  toBase64Url,
  verifyPin,
} from './appLock';

const fakeStorage = () => {
  const data = new Map<string, string>();

  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isValidPin', () => {
  it('wants exactly four digits', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin(' 1234')).toBe(false);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('abcd')).toBe(false);
    expect(isValidPin('')).toBe(false);
  });
});

describe('hashPin', () => {
  it('is stable for the same PIN and salt, and different for another salt', async () => {
    const first = await hashPin('1234', 'a');
    const again = await hashPin('1234', 'a');
    const otherSalt = await hashPin('1234', 'b');

    expect(first).toBe(again);
    expect(first).not.toBe(otherSalt);
    expect(first).toHaveLength(64); // 32 bytes of SHA-256, as hex.
  });

  it('does not contain the PIN itself', async () => {
    expect(await hashPin('4321', 'pepper')).not.toContain('4321');
  });
});

describe('the stored lock', () => {
  it('is off until a PIN is set, and can be removed again', async () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });

    expect(isLockEnabled()).toBe(false);

    await setPin('1234');
    expect(isLockEnabled()).toBe(true);

    clearLock();
    expect(isLockEnabled()).toBe(false);
    expect(readLock()).toBeNull();
  });

  it('verifies the PIN it stored and refuses the others', async () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });
    await setPin('2468');

    expect(await verifyPin('2468')).toBe(true);
    expect(await verifyPin('1357')).toBe(false);
    expect(await verifyPin('24680')).toBe(false);
  });

  it('refuses to store something that is not four digits', async () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });

    expect(await setPin('12')).toBe(false);
    expect(isLockEnabled()).toBe(false);
  });

  it('is off when the device remembers nothing', async () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });

    expect(await verifyPin('1234')).toBe(false);
  });

  it('ignores a damaged record instead of crashing the app', () => {
    const storage = fakeStorage();
    storage.setItem('shlanu:app-lock', 'not json');
    vi.stubGlobal('window', { localStorage: storage });

    expect(readLock()).toBeNull();

    storage.setItem('shlanu:app-lock', '{"salt":"x"}');
    expect(readLock()).toBeNull();
  });

  it('survives a storage that throws', async () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('denied');
      },
    });

    expect(isLockEnabled()).toBe(false);
    expect(await setPin('1234')).toBe(false);
    expect(() => clearLock()).not.toThrow();
  });

  it('stores a hash rather than the PIN', async () => {
    const storage = fakeStorage();
    vi.stubGlobal('window', { localStorage: storage });
    await setPin('9876');

    const raw = storage.getItem('shlanu:app-lock') ?? '';

    expect(raw).not.toContain('9876');
    expect(JSON.parse(raw)).toHaveProperty('salt');
  });
});

describe('biometric unlock record', () => {
  it('round-trips credential ids through base64url', () => {
    const bytes = new Uint8Array([0, 1, 250, 251, 252, 253, 254, 255]);
    expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes);
    expect(toBase64Url(bytes)).not.toMatch(/[+/=]/);
  });

  it('keeps the credential when the PIN changes and drops it on disable', async () => {
    const storage = fakeStorage();
    vi.stubGlobal('window', { localStorage: storage });
    await setPin('1234');
    const record = JSON.parse(storage.getItem('shlanu:app-lock') ?? '{}');
    storage.setItem(
      'shlanu:app-lock',
      JSON.stringify({ ...record, credentialId: 'abc-_123' })
    );
    expect(isBiometricEnabled()).toBe(true);

    await setPin('5678');
    expect(isBiometricEnabled()).toBe(true);
    expect(await verifyPin('5678')).toBe(true);

    disableBiometric();
    expect(isBiometricEnabled()).toBe(false);
    expect(await verifyPin('5678')).toBe(true);
  });
});

describe('forgotten PIN reset', () => {
  it('keeps the PIN until sign-in completes the reset', async () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });
    await setPin('1234');

    requestPinReset();
    // Asking alone never removes the lock.
    expect(isLockEnabled()).toBe(true);

    expect(completePinResetAfterSignIn()).toBe(true);
    expect(isLockEnabled()).toBe(false);
    // The request is spent; a later sign-in clears nothing.
    expect(completePinResetAfterSignIn()).toBe(false);
  });

  it('does nothing on sign-in when no reset was requested', async () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });
    await setPin('1234');

    expect(completePinResetAfterSignIn()).toBe(false);
    expect(isLockEnabled()).toBe(true);
  });

  it('ignores an expired reset request', async () => {
    const storage = fakeStorage();
    vi.stubGlobal('window', { localStorage: storage });
    await setPin('1234');
    storage.setItem(
      'shlanu:app-lock-reset-pending',
      String(Date.now() - PIN_RESET_WINDOW_MS - 1)
    );

    expect(completePinResetAfterSignIn()).toBe(false);
    expect(isLockEnabled()).toBe(true);
  });

  it('a newly chosen PIN cancels a pending reset', async () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });
    await setPin('1234');
    requestPinReset();
    await setPin('5678');

    expect(completePinResetAfterSignIn()).toBe(false);
    expect(await verifyPin('5678')).toBe(true);
  });
});
