import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  LOCALE_LABELS,
  LOCALE_SHORT_LABELS,
  RTL_LOCALES,
  SUPPORTED_LOCALES,
  applyLocale,
  normalizeLocale,
} from './locale';

afterEach(() => vi.unstubAllGlobals());

describe('normalizeLocale', () => {
  it('accepts every supported locale', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(normalizeLocale(locale)).toBe(locale);
      expect(LOCALE_LABELS[locale]).toBeTruthy();
      expect(LOCALE_SHORT_LABELS[locale]).toBeTruthy();
    }
  });

  it('maps Portuguese variants to pt-BR and falls back to Hebrew', () => {
    expect(normalizeLocale('pt')).toBe('pt-BR');
    expect(normalizeLocale('pt-PT')).toBe('pt-BR');
    expect(normalizeLocale('xx')).toBe('he');
    expect(normalizeLocale(null)).toBe('he');
  });

  it('marks only Hebrew and Arabic as RTL', () => {
    expect([...RTL_LOCALES].sort()).toEqual(['ar', 'he']);
  });
});

describe('applyLocale', () => {
  it('sets lang/dir for Arabic (RTL) and Spanish (LTR)', () => {
    const attrs: Record<string, string> = {};
    vi.stubGlobal('document', {
      documentElement: {
        setAttribute: (name: string, value: string) => {
          attrs[name] = value;
        },
      },
    });
    vi.stubGlobal('window', { localStorage: { setItem: () => undefined } });
    applyLocale('ar');
    expect(attrs).toEqual({ lang: 'ar', dir: 'rtl' });
    applyLocale('es');
    expect(attrs).toEqual({ lang: 'es', dir: 'ltr' });
  });
});
