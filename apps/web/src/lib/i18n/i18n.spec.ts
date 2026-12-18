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
