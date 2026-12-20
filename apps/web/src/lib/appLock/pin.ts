import { PIN_RESET_WINDOW_MS, RESET_PENDING_KEY, STORAGE_KEY } from './constants';
import { hashPin, isValidPin, randomSalt } from './crypto';
import { isLockEnabled, readLock, storage } from './storage';
import type { LockRecord } from './storage';

/** Stores a new PIN. An invalid one is ignored rather than saved half-way. */
export const setPin = async (pin: string): Promise<boolean> => {
  if (!isValidPin(pin)) return false;

  const store = storage();
  if (!store) return false;

  const salt = randomSalt();
  // Changing the PIN keeps biometric unlock enrolled on this device.
  const credentialId = readLock()?.credentialId;
  const record: LockRecord = {
    salt,
    hash: await hashPin(pin, salt),
    ...(credentialId ? { credentialId } : {}),
  };

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(record));
    // A freshly chosen PIN supersedes any forgotten-PIN reset request.
    store.removeItem(RESET_PENDING_KEY);
    return true;
  } catch {
    return false;
  }
};

export const verifyPin = async (pin: string): Promise<boolean> => {
  const record = readLock();
  if (!record) return false;

  return (await hashPin(pin, record.salt)) === record.hash;
};

export const clearLock = (): void => {
  try {
    storage()?.removeItem(STORAGE_KEY);
    storage()?.removeItem(RESET_PENDING_KEY);
  } catch {
    // The lock simply stays; the user can try again.
  }
};

/**
 * Remembers that the PIN was forgotten, so the next full sign-in clears it.
 * Call this right before signing out from the lock screen.
 */
export const requestPinReset = (): void => {
  if (!isLockEnabled()) return;

  try {
    storage()?.setItem(RESET_PENDING_KEY, String(Date.now()));
  } catch {
    // Without storage there is nothing to reset later either.
  }
};

/**
 * Completes a forgotten-PIN reset after a full account sign-in.
 *
 * Must only be called once the server has accepted the account credentials
 * (password or Google). Returns true when an old PIN was actually cleared,
 * so the caller can tell the person they may set a new one in Settings.
 * An expired or missing request clears nothing.
 */
export const completePinResetAfterSignIn = (): boolean => {
  const store = storage();
  if (!store) return false;

  try {
    const raw = store.getItem(RESET_PENDING_KEY);
    if (!raw) return false;

    store.removeItem(RESET_PENDING_KEY);

    const requestedAt = Number(raw);
    const fresh =
      Number.isFinite(requestedAt) && Date.now() - requestedAt <= PIN_RESET_WINDOW_MS;
    if (!fresh || !isLockEnabled()) return false;

    clearLock();
    return true;
  } catch {
    return false;
  }
};
