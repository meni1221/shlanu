import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  forgetInstallDismissal,
  hasDismissedInstall,
  isIosDevice,
  isStandalone,
  rememberInstallDismissed,
} from './install';

const fakeStorage = () => {
  const data = new Map<string, string>();

  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};

const stubWindow = (
  options: {
    standalone?: boolean;
    storage?: ReturnType<typeof fakeStorage>;
  } = {},
) => {
  vi.stubGlobal('window', {
    localStorage: options.storage ?? fakeStorage(),
    matchMedia: () => ({ matches: options.standalone ?? false }),
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the install dismissal', () => {
  it('starts undismissed, remembers a dismissal, and forgets it on request', () => {
    stubWindow();

    expect(hasDismissedInstall()).toBe(false);

    rememberInstallDismissed();
    expect(hasDismissedInstall()).toBe(true);

    forgetInstallDismissal();
    expect(hasDismissedInstall()).toBe(false);
  });

  it('treats a storage that throws as an empty one', () => {
    // Safari in a private window throws on localStorage access.
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('denied');
      },
      matchMedia: () => ({ matches: false }),
    });

    expect(hasDismissedInstall()).toBe(false);
    expect(() => rememberInstallDismissed()).not.toThrow();
    expect(() => forgetInstallDismissal()).not.toThrow();
  });
});

describe('isStandalone', () => {
  it('is true when the browser reports the installed display mode', () => {
    stubWindow({ standalone: true });

    expect(isStandalone()).toBe(true);
  });

  it('is true in an iOS web app, which has no display-mode media query', () => {
    stubWindow();
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone)',
      standalone: true,
    });

    expect(isStandalone()).toBe(true);
  });

  it('is false in an ordinary browser tab', () => {
    stubWindow();
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0)' });

    expect(isStandalone()).toBe(false);
  });
});

describe('isIosDevice', () => {
  it('recognises the phones that need manual instructions', () => {
    expect(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)')).toBe(true);
  });

  it('counts an iPad pretending to be a Mac', () => {
    // iPadOS 13+ sends a Macintosh user agent and adds touch points.
    const desktopSafari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

    expect(isIosDevice(desktopSafari, 5)).toBe(true);
    expect(isIosDevice(desktopSafari, 0)).toBe(false);
  });

  it('leaves Android alone, because it installs through the prompt', () => {
    expect(isIosDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe(false);
  });
});
