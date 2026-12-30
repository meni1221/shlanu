import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SURFACE_STYLE,
  loadSurfaceStyle,
  resolveTheme,
  setSurfaceStyle,
} from './theme';

const fakeStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
};

describe('resolveTheme', () => {
  it('keeps an explicit light preference on a dark system', () => {
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('keeps an explicit dark preference on a light system', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('follows the system in system mode', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});

describe('surface style', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to classic when nothing is stored', () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() });
    expect(DEFAULT_SURFACE_STYLE).toBe('classic');
    expect(loadSurfaceStyle()).toBe('classic');
  });

  it('falls back to classic for an unknown stored value', () => {
    const storage = fakeStorage();
    storage.setItem('shlanu:surface', 'neon');
    vi.stubGlobal('window', { localStorage: storage });
    expect(loadSurfaceStyle()).toBe('classic');
  });

  it('saves glass and applies it to the root element', () => {
    const storage = fakeStorage();
    const attributes = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: storage });
    const links = ['/favicon.svg', '/favicon.png', '/apple-touch-icon.png'].map((href) => {
      const values = new Map([['href', href]]);
      return {
        getAttribute: (name: string) => values.get(name) ?? null,
        setAttribute: (name: string, value: string) => {
          values.set(name, value);
        },
      };
    });
    vi.stubGlobal('document', {
      documentElement: {
        setAttribute: (name: string, value: string) => {
          attributes.set(name, value);
        },
      },
      querySelectorAll: () => links,
    });

    expect(setSurfaceStyle('glass')).toBe('glass');
    expect(storage.getItem('shlanu:surface')).toBe('glass');
    expect(attributes.get('data-surface')).toBe('glass');
    expect(loadSurfaceStyle()).toBe('glass');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/favicon-glass.svg',
      '/favicon-glass.png',
      '/apple-touch-icon-glass.png',
    ]);

    setSurfaceStyle('classic');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/favicon.svg',
      '/favicon.png',
      '/apple-touch-icon.png',
    ]);
  });
});
