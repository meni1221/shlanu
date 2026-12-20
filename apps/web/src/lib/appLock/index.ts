/**
 * The pocket lock: four digits between an unlocked phone in a pocket and the
 * family's data.
 *
 * This is a convenience lock, not encryption. The PIN is kept on the device as
 * a salted hash, nothing is decrypted with it, and the session cookie is still
 * the thing the server checks. It exists because a phone in a bag presses
 * buttons, not because someone is attacking the device.
 *
 * Split by concern: `constants` (keys and timings), `crypto` (hashing and
 * encoding), `storage` (the stored record), `pin` (set/verify/reset) and
 * `biometric` (WebAuthn unlock). This barrel keeps the public surface that
 * `lib/appLock` always had.
 */

export { LOCK_AFTER_MS, PIN_LENGTH, PIN_RESET_WINDOW_MS } from './constants';
export { fromBase64Url, hashPin, isValidPin, toBase64Url } from './crypto';
export { isLockEnabled, readLock } from './storage';
export type { LockRecord } from './storage';
export {
  clearLock,
  completePinResetAfterSignIn,
  requestPinReset,
  setPin,
  verifyPin,
} from './pin';
export {
  disableBiometric,
  enableBiometric,
  isBiometricEnabled,
  isBiometricSupported,
  unlockWithBiometric,
} from './biometric';
