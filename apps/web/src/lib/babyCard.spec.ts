import { afterEach, describe, expect, it, vi } from 'vitest';
import { dismissBabyCard, isBabyCardDismissed } from './babyCard';

const fakeStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
};

afterEach(() => vi.unstubAllGlobals());

describe('baby card dismissal', () => {
  it('shows the card until it is hidden, then remembers', () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });

    expect(isBabyCardDismissed()).toBe(false);
    dismissBabyCard();
    expect(isBabyCardDismissed()).toBe(true);
  });

  it('never throws when storage is blocked', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('blocked');
      },
    });

    expect(isBabyCardDismissed()).toBe(false);
    expect(() => dismissBabyCard()).not.toThrow();
  });
});
