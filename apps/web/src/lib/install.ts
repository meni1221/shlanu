/**
 * Installing the app on the home screen, and remembering that the offer was
 * turned down.
 *
 * The card is a suggestion, not a nag: a browser that cannot install the app
 * never sees it, a phone that already has it never sees it, and a dismissal is
 * remembered for this device.
 */

const STORAGE_KEY = 'shlanu:install-dismissed';

/** The non-standard event Chrome fires once the app is installable. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Storage is treated as optional: private windows and browsers with site data
 * blocked throw on access, and a forgotten dismissal is only an extra card.
 */
const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const hasDismissedInstall = (): boolean => {
  try {
    return storage()?.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export const rememberInstallDismissed = (): void => {
  try {
    storage()?.setItem(STORAGE_KEY, '1');
  } catch {
    // Nothing to do: the card simply appears again next visit.
  }
};

/** Used by the settings screen, so a dismissal is not permanent. */
export const forgetInstallDismissal = (): void => {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    // Same as above.
  }
};

/** Already running as an installed app: there is nothing left to offer. */
export const isStandalone = (): boolean => {
  if (typeof window === 'undefined') return false;

  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  } catch {
    // An unusual webview without matchMedia: fall through to the iOS flag.
  }

  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
};

/**
 * Whether this is an iPhone or an iPad.
 *
 * iPadOS reports a desktop Safari user agent, so the touch-point count is what
 * tells an iPad apart from a Mac; without that check the instructions would
 * never appear on the device that needs them most.
 */
export const isIosDevice = (userAgent?: string, maxTouchPoints?: number): boolean => {
  // Guarded rather than defaulted: older Node (the test runner) has no
  // `navigator`, and a default parameter would throw before the check runs.
  const ua = userAgent ?? (typeof navigator === 'undefined' ? '' : navigator.userAgent);
  const touch =
    maxTouchPoints ?? (typeof navigator === 'undefined' ? 0 : (navigator.maxTouchPoints ?? 0));

  if (/iPhone|iPad|iPod/i.test(ua)) return true;

  return /Macintosh/.test(ua) && touch > 1;
};
