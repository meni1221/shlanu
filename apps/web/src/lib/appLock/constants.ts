export const STORAGE_KEY = 'shlanu:app-lock';

/**
 * Set when the person taps "I forgot the code" on the lock screen and signs
 * out. The PIN itself is only cleared after they sign back in with the full
 * account credentials (password or Google) — see
 * `completePinResetAfterSignIn`. Clearing it at sign-out time would let
 * anyone holding the unlocked phone remove the lock without proving anything.
 */
export const RESET_PENDING_KEY = 'shlanu:app-lock-reset-pending';

/** A forgotten-PIN reset stays valid for a week; after that, ask again. */
export const PIN_RESET_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** How much can happen before four digits are a nuisance instead of a help. */
export const PIN_LENGTH = 4;

/** Leaving the app for longer than this brings the lock back. */
export const LOCK_AFTER_MS = 60 * 1000;
