/**
 * The pocket lock: four digits between an unlocked phone in a pocket and the
 * family's data.
 *
 * This is a convenience lock, not encryption. The PIN is kept on the device as
 * a salted hash, nothing is decrypted with it, and the session cookie is still
 * the thing the server checks. It exists because a phone in a bag presses
 * buttons, not because someone is attacking the device.
 */

const STORAGE_KEY = 'shlanu:app-lock';

/** How much can happen before four digits are a nuisance instead of a help. */
export const PIN_LENGTH = 4;

/** Leaving the app for longer than this brings the lock back. */
export const LOCK_AFTER_MS = 60 * 1000;

export interface LockRecord {
  salt: string;
  hash: string;
}

const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/** A last resort for a browser without Web Crypto; this lock is not a vault. */
const fnv1a = (text: string): string => {
  let hash = 0x811c9dc5;

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return hash.toString(16).padStart(8, '0');
};

/** The stored value for a PIN. The salt keeps two equal PINs two different hashes. */
export const hashPin = async (pin: string, salt: string): Promise<string> => {
  const text = `${salt}:${pin}`;
  const subtle = globalThis.crypto?.subtle;

  if (!subtle) return fnv1a(text);

  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return toHex(new Uint8Array(digest));
};

const randomSalt = (): string => {
  const bytes = new Uint8Array(16);
  const source = globalThis.crypto;

  if (source?.getRandomValues) {
    source.getRandomValues(bytes);
    return toHex(bytes);
  }

  // Math.random is enough to keep two devices' hashes apart; see the note above.
  return Array.from(bytes, () => Math.floor(Math.random() * 256))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

export const isValidPin = (pin: string): boolean => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);

export const readLock = (): LockRecord | null => {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as LockRecord).salt === 'string' &&
      typeof (parsed as LockRecord).hash === 'string'
    ) {
      return {
        salt: (parsed as LockRecord).salt,
        hash: (parsed as LockRecord).hash,
      };
    }

    return null;
  } catch {
    return null;
  }
};

export const isLockEnabled = (): boolean => readLock() !== null;

/** Stores a new PIN. An invalid one is ignored rather than saved half-way. */
export const setPin = async (pin: string): Promise<boolean> => {
  if (!isValidPin(pin)) return false;

  const store = storage();
  if (!store) return false;

  const salt = randomSalt();
  const record: LockRecord = { salt, hash: await hashPin(pin, salt) };

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(record));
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
  } catch {
    // The lock simply stays; the user can try again.
  }
};
