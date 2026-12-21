import { afterEach, describe, expect, it, vi } from 'vitest';
import { t, translateServerMessage } from './index';
import { EN_TRANSLATIONS } from './en';

const setLocale = (locale: string) => {
  vi.stubGlobal('window', {
    localStorage: { getItem: () => locale },
  });
};

afterEach(() => vi.unstubAllGlobals());

describe('t', () => {
  it('returns the Hebrew source by default', () => {
    setLocale('he');
    expect(t('משימות')).toBe('משימות');
  });

  it('translates to English and interpolates variables', () => {
    setLocale('en');
    expect(t('משימות')).toBe('Tasks');
    expect(t('שלב {0} מתוך {1}', [2, 5])).toBe('Step 2 of 5');
  });

  it('falls back to the source for unknown strings', () => {
    setLocale('en');
    expect(t('מחרוזת שלא תורגמה')).toBe('מחרוזת שלא תורגמה');
  });

  it('has an English entry for the main navigation labels', () => {
    for (const label of ['בית', 'משימות', 'יומן', 'תינוק', 'תקציב', 'הגדרות']) {
      expect(EN_TRANSLATIONS[label]).toBeTruthy();
    }
  });
});

describe('translateServerMessage', () => {
  it('maps known server messages and insight patterns', () => {
    setLocale('en');
    expect(translateServerMessage('משימה לא נמצאה')).toBe('Task not found');
    expect(
      translateServerMessage(
        'בקצב ההוצאות הנוכחי התקציב צפוי להיגמר בעוד כ-5 ימים, לפני סוף המחזור.',
      ),
    ).toContain('5 days');
  });

  it('leaves Hebrew untouched in Hebrew mode', () => {
    setLocale('he');
    expect(translateServerMessage('משימה לא נמצאה')).toBe('משימה לא נמצאה');
  });
});

import { ES_TRANSLATIONS } from './locales/es';
import { FR_TRANSLATIONS } from './locales/fr';
import { DE_TRANSLATIONS } from './locales/de';
import { AR_TRANSLATIONS } from './locales/ar';
import { RU_TRANSLATIONS } from './locales/ru';
import { PT_BR_TRANSLATIONS } from './locales/pt-BR';

const NEW_LOCALES = {
  es: ES_TRANSLATIONS,
  fr: FR_TRANSLATIONS,
  de: DE_TRANSLATIONS,
  ar: AR_TRANSLATIONS,
  ru: RU_TRANSLATIONS,
  'pt-BR': PT_BR_TRANSLATIONS,
} as const;

const placeholders = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe('global locales', () => {
  it.each(Object.entries(NEW_LOCALES))(
    '%s covers every English key with matching placeholders',
    (_locale, dictionary) => {
      expect(Object.keys(dictionary).sort()).toEqual(
        Object.keys(EN_TRANSLATIONS).sort(),
      );
      for (const [source, english] of Object.entries(EN_TRANSLATIONS)) {
        expect(dictionary[source]?.trim()).toBeTruthy();
        expect(placeholders(dictionary[source])).toEqual(
          placeholders(english),
        );
      }
    },
  );

  it('translates navigation in Spanish, Arabic and Russian', () => {
    setLocale('es');
    expect(t('משימות')).toBe(ES_TRANSLATIONS['משימות']);
    setLocale('ar');
    expect(t('משימות')).toBe(AR_TRANSLATIONS['משימות']);
    setLocale('ru');
    expect(t('משימות')).toBe(RU_TRANSLATIONS['משימות']);
    setLocale('pt-BR');
    expect(t('משימות')).toBe(PT_BR_TRANSLATIONS['משימות']);
  });
});
