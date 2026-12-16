/**
 * The first-run tour: whether it was seen, and the one channel that opens it
 * again from anywhere in the app.
 *
 * The tour is not tied to an account. Someone who opens the app on a second
 * device gets the tour there too — it is a five-step introduction, not a
 * setting, and the header menu can always replay it.
 */

const STORAGE_KEY = 'shlanu:tour-seen';

const TOUR_EVENT = 'shlanu:tour:start';

const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const hasSeenTour = (): boolean => {
  try {
    return storage()?.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export const rememberTour = (): void => {
  try {
    storage()?.setItem(STORAGE_KEY, '1');
  } catch {
    // The tour will simply open again next time.
  }
};

/** Asks the mounted tour to open, wherever the request came from. */
export const startTour = (): void => {
  window.dispatchEvent(new Event(TOUR_EVENT));
};

/** Subscribes to those requests. Returns the unsubscribe function. */
export const onTourStart = (handler: () => void): (() => void) => {
  window.addEventListener(TOUR_EVENT, handler);
  return () => window.removeEventListener(TOUR_EVENT, handler);
};
