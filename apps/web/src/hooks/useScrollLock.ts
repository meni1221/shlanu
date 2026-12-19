import { useEffect } from 'react';
import { lockScroll, unlockScroll } from '../lib/scrollLock';

/**
 * Freezes the page behind a popup while `active` is true, so dragging on
 * the backdrop cannot scroll the content underneath (see lib/scrollLock).
 */
export const useScrollLock = (active: boolean): void => {
  useEffect(() => {
    if (!active) return;
    lockScroll();
    return unlockScroll;
  }, [active]);
};
