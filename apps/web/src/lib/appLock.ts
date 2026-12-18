import { t } from './i18n';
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

/**
 * Set when the person taps "I forgot the code" on the lock screen and signs
 * out. The PIN itself is only cleared after they sign back in with the full
 * account credentials (password or Google) — see
 * `completePinResetAfterSignIn`. Clearing it at sign-out time would let
 * anyone holding the unlocked phone remove the lock without proving anything.
 */
const RESET_PENDING_KEY = 'shlanu:app-lock-reset-pending';

/** A forgotten-PIN reset stays valid for a week; after that, ask again. */
export const PIN_RESET_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** How much can happen before four digits are a nuisance instead of a help. */
export const PIN_LENGTH = 4;

/** Leaving the app for longer than this brings the lock back. */
export const LOCK_AFTER_MS = 60 * 1000;

export interface LockRecord {
  salt: string;
  hash: string;
  /** WebAuthn credential id (base64url) when biometric unlock is on. */
  credentialId?: string;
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
      const record = parsed as LockRecord;
      return {
        salt: record.salt,
        hash: record.hash,
        ...(typeof record.credentialId === 'string' ? { credentialId: record.credentialId } : {}),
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

/**
 * Biometric unlock through WebAuthn, as a local alternative to typing the PIN.
 *
 * The pocket lock is a convenience lock (see the note at the top), so the
 * credential never leaves the device and nothing is verified on the server:
 * the platform authenticator (Face ID / fingerprint) only proves the person
 * holding the phone passed the device check. The PIN stays as the fallback.
 */

export const toBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const fromBase64Url = (value: string): Uint8Array<ArrayBuffer> => {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
};

const randomBytes = (length: number): Uint8Array<ArrayBuffer> => {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
};

export const isBiometricEnabled = (): boolean => Boolean(readLock()?.credentialId);

/** True when this device has Face ID / fingerprint usable from the browser. */
export const isBiometricSupported = async (): Promise<boolean> => {
  try {
    return Boolean(
      window.PublicKeyCredential &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()),
    );
  } catch {
    return false;
  }
};

const saveRecord = (record: LockRecord): boolean => {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
};

/** Enrolls this device's biometric authenticator. Needs a PIN set first. */
export const enableBiometric = async (): Promise<boolean> => {
  const record = readLock();
  if (!record || !(await isBiometricSupported())) return false;

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: { name: t('שלנו') },
        user: {
          id: randomBytes(16),
          name: 'shlanu-device',
          displayName: t('שלנו'),
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        attestation: 'none',
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) return false;

    return saveRecord({
      ...record,
      credentialId: toBase64Url(new Uint8Array(credential.rawId)),
    });
  } catch {
    return false;
  }
};

export const disableBiometric = (): void => {
  const record = readLock();
  if (!record) return;
  const { credentialId: _removed, ...rest } = record;
  saveRecord(rest);
};

/** Asks the device for Face ID / fingerprint; true when it passes. */
export const unlockWithBiometric = async (): Promise<boolean> => {
  const credentialId = readLock()?.credentialId;
  if (!credentialId || !(await isBiometricSupported())) return false;

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        allowCredentials: [
          {
            type: 'public-key',
            id: fromBase64Url(credentialId),
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    return assertion !== null;
  } catch {
    return false;
  }
};
