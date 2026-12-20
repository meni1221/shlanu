import { t } from '../i18n';
import { fromBase64Url, randomBytes, toBase64Url } from './crypto';
import { readLock, saveRecord } from './storage';

/**
 * Biometric unlock through WebAuthn, as a local alternative to typing the PIN.
 *
 * The pocket lock is a convenience lock (see the note in `./index`), so the
 * credential never leaves the device and nothing is verified on the server:
 * the platform authenticator (Face ID / fingerprint) only proves the person
 * holding the phone passed the device check. The PIN stays as the fallback.
 */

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
