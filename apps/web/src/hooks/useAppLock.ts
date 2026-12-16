import { useCallback, useEffect, useRef, useState } from 'react';
import { LOCK_AFTER_MS, isLockEnabled } from '../lib/appLock';

/**
 * Decides when the app is locked, and remembers that the PIN was entered.
 *
 * The lock is armed on a fresh page load (otherwise a reload would be the
 * easiest way around it) and comes back after the tab was hidden for a minute —
 * which is what happens when a phone goes into a pocket.
 */
export const useAppLock = () => {
  const [locked, setLocked] = useState(() => isLockEnabled());
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now();
        return;
      }

      const away = hiddenAt.current === null ? 0 : Date.now() - hiddenAt.current;
      hiddenAt.current = null;

      if (away >= LOCK_AFTER_MS && isLockEnabled()) setLocked(true);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const unlock = useCallback(() => setLocked(false), []);

  return { locked, unlock };
};
