import { EN_TRANSLATIONS } from './en';

/**
 * Minimal gettext-style translation.
 *
 * Hebrew is the source language and the default. In English mode the Hebrew
 * source string is looked up in `en.ts`; a missing entry falls back to the
 * Hebrew, so a forgotten string degrades to one Hebrew label instead of a
 * broken screen. Switching language reloads the app (see `switchLocale`),
 * which is what lets module-level constants use `t()` safely: they are
 * evaluated once, in the language the app booted in.
 *
 * Variables: `t('שלום {name}', { name })` or positional `t('{0} משימות', [n])`.
 * Plural forms are chosen by the caller, e.g.
 * `count === 1 ? t('משימה אחת') : t('{0} משימות', [count])`, because Hebrew
 * and English plural rules differ per noun and a generic rule would be wrong
 * as often as it is right.
 */
const activeLocale = (): string => {
  try {
    return window.localStorage.getItem('shlanu:locale') === 'en' ? 'en' : 'he';
  } catch {
    return 'he';
  }
};

export type TranslationVars = Record<string, string | number> | Array<string | number>;

const interpolate = (text: string, vars?: TranslationVars): string => {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = Array.isArray(vars) ? vars[Number(key)] : vars[key];
    return value === undefined ? match : String(value);
  });
};

/** Translates a Hebrew source string into the active UI language. */
export const t = (source: string, vars?: TranslationVars): string => {
  if (activeLocale() !== 'en') return interpolate(source, vars);
  return interpolate(EN_TRANSLATIONS[source] ?? source, vars);
};

/**
 * Translates a message that came from the API. The server sends Hebrew text;
 * known messages have entries in the dictionary, unknown ones (for example
 * text that embeds a name) pass through unchanged.
 */
const SERVER_PATTERNS: Array<[RegExp, string]> = [
  [
    /^בקצב ההוצאות הנוכחי התקציב צפוי להיגמר בעוד כ-(.+) ימים, לפני סוף המחזור\.$/,
    'At the current pace the budget will run out in about $1 days, before the cycle ends.',
  ],
  [
    /^נוצלו (.+) מהתקציב, בזמן שעברו (.+) מהמחזור\.$/,
    '$1 of the budget used, while $2 of the cycle has passed.',
  ],
  [
    /^ההוצאות על (.+) גדלו ב-(.+) לעומת אותו שלב במחזור הקודם \((.+) יותר\)\.$/,
    'Spending on $1 grew by $2 compared with the same point in the previous cycle ($3 more).',
  ],
  [
    /^הוצאתם (.+) פחות מאשר באותו שלב במחזור הקודם\.$/,
    'You spent $1 less than at the same point in the previous cycle.',
  ],
  [
    /^(.+) היא הקטגוריה הגדולה במחזור: (.+), (.+) מכל ההוצאות\.$/,
    '$1 is the biggest category this cycle: $2, $3 of all spending.',
  ],
  [
    /^ההוצאה הבודדת הגדולה במחזור היא (.+) בסך (.+)\.$/,
    'The biggest single expense this cycle is $1 at $2.',
  ],
  [
    /^יום (ראשון|שני|שלישי|רביעי|חמישי|שישי)|שבת הוא היום עם הכי הרבה הוצאות במחזור: (.+)\.$/,
    'The busiest spending day this cycle totals $2.',
  ],
  [/^בוקר טוב, (.+)$/, 'Good morning, $1'],
  [/^האכלה אחרונה לפני (.+)$/, 'Last feeding $1 ago'],
  [/^המשימה "(.+)" עברה את תאריך היעד$/, 'The task "$1" is past its due date'],
  [/^שם הקטגוריה יכול להכיל עד (.+) תווים$/, 'Category name can be up to $1 characters'],
];

export const translateServerMessage = (message: string): string => {
  if (activeLocale() !== 'en') return message;
  const exact = EN_TRANSLATIONS[message];
  if (exact) return exact;
  for (const [pattern, replacement] of SERVER_PATTERNS) {
    if (pattern.test(message)) return message.replace(pattern, replacement);
  }
  return message;
};
