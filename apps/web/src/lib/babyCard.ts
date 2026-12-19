/**
 * Whether the "add a baby" home card has been hidden on this device.
 *
 * Roommates and couples without a baby hide it once and it stays gone; the
 * baby can still be added later from the settings. Storage is optional:
 * private windows throw on access, and a failure to remember must never
 * take the page down — the card simply appears again next visit.
 */
const STORAGE_KEY = 'shlanu:baby-card-dismissed';

export const isBabyCardDismissed = (): boolean => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export const dismissBabyCard = (): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // Nothing to do: it will show again next visit.
  }
};
