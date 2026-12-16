import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasSeenTour, onTourStart, rememberTour, startTour } from './tour';

const fakeStorage = () => {
  const data = new Map<string, string>();

  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the tour memory', () => {
  it('starts unseen and stays seen once it is finished', () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });

    expect(hasSeenTour()).toBe(false);

    rememberTour();
    expect(hasSeenTour()).toBe(true);
  });

  it('shows the tour again when storage cannot remember it', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('denied');
      },
    });

    expect(hasSeenTour()).toBe(false);
    expect(() => rememberTour()).not.toThrow();
  });
});

describe('the tour channel', () => {
  it('lets any screen open the tour, and can stop listening', () => {
    const listeners = new Set<(event: Event) => void>();

    vi.stubGlobal('window', {
      addEventListener: (_name: string, handler: (event: Event) => void) =>
        void listeners.add(handler),
      removeEventListener: (_name: string, handler: (event: Event) => void) =>
        void listeners.delete(handler),
      dispatchEvent: (event: Event) => {
        listeners.forEach((listener) => listener(event));
        return true;
      },
    });

    const opened = vi.fn();
    const unsubscribe = onTourStart(opened);

    startTour();
    expect(opened).toHaveBeenCalledTimes(1);

    unsubscribe();
    startTour();
    expect(opened).toHaveBeenCalledTimes(1);
  });
});
