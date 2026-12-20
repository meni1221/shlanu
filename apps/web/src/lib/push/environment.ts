/** Where this browser stands before anything is asked of it. */
export type PushEnvironment = 'unsupported' | 'ios-requires-install' | 'ready';

const isStandalone = (): boolean => {
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  // iOS reports an installed app through a non-standard property.
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
};

const isIos = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  // iPadOS 13+ reports itself as a Mac; the touch points give it away.
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * iOS only allows push for a web app that was added to the home screen, and
 * only from 16.4. Saying so up front is friendlier than a button that fails.
 */
export const pushEnvironment = (): PushEnvironment => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unsupported';

  const supported =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!supported) return 'unsupported';

  if (isIos() && !isStandalone()) return 'ios-requires-install';

  return 'ready';
};
