import { setFormatLocale } from './format';
import type { Locale } from './types';

/**
 * Locale handling for the UI shell.
 *
 * The app ships Hebrew-first (RTL) with full translations for English,
 * Spanish, French, German, Arabic (RTL), Russian and Brazilian Portuguese.
 * Switching updates the document direction, the language attribute and the
 * locale used by every date/number/currency formatter, and reloads so every
 * translated string (see `lib/i18n`) resolves in the new language.
 */

const STORAGE_KEY = 'shlanu:locale';

export const SUPPORTED_LOCALES: Locale[] = [
  'he',
  'en',
  'es',
  'fr',
  'de',
  'ar',
  'ru',
  'pt-BR',
];

export const LOCALE_LABELS: Record<Locale, string> = {
  he: 'עברית',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  ar: 'العربية',
  ru: 'Русский',
  'pt-BR': 'Português (Brasil)',
};

export const LOCALE_SHORT_LABELS: Record<Locale, string> = {
  he: 'עב',
  en: 'EN',
  es: 'ES',
  fr: 'FR',
  de: 'DE',
  ar: 'عر',
  ru: 'RU',
  'pt-BR': 'PT',
};

export const RTL_LOCALES: ReadonlySet<Locale> = new Set(['he', 'ar']);

const FORMAT_LOCALES: Record<Locale, string> = {
  he: 'he-IL',
  en: 'en-GB',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ar: 'ar-EG',
  ru: 'ru-RU',
  'pt-BR': 'pt-BR',
};

export const normalizeLocale = (value: string | null | undefined): Locale => {
  if (!value) return 'he';
  const normalized = value.toLowerCase();
  if (normalized === 'pt' || normalized.startsWith('pt-')) return 'pt-BR';
  const match = SUPPORTED_LOCALES.find(
    (locale) => locale.toLowerCase() === normalized.split('-')[0],
  );
  return match ?? 'he';
};

export const getStoredLocale = (): Locale => {
  if (typeof window === 'undefined') return 'he';
  try {
    return normalizeLocale(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'he';
  }
};

/** Applies a locale to the document and remembers it for the next visit. */
export const applyLocale = (locale: Locale): void => {
  const direction = RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
  const root = document.documentElement;

  root.setAttribute('lang', locale);
  root.setAttribute('dir', direction);
  setFormatLocale(FORMAT_LOCALES[locale]);

  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Private browsing: the preference just won't survive a reload.
  }
};

/**
 * Switches the UI language and reloads. The reload is deliberate: translated
 * strings are resolved when modules load, so a fresh boot is what guarantees
 * every screen, constant and formatter agrees on the new language.
 */
export const switchLocale = (locale: Locale): void => {
  if (getStoredLocale() === locale) return;
  applyLocale(locale);
  window.location.reload();
};
