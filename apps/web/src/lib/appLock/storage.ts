import { STORAGE_KEY } from './constants';

export interface LockRecord {
  salt: string;
  hash: string;
  /** WebAuthn credential id (base64url) when biometric unlock is on. */
  credentialId?: string;
}

export const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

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

export const saveRecord = (record: LockRecord): boolean => {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
};
