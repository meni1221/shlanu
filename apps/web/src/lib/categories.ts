import type { CategoryKind } from './types';

/**
 * The closed list of categories each form offers.
 *
 * The lists live on the client so changing a label is not a database
 * migration; a family can extend them with its own categories, which are
 * stored on the family row and merged after these presets.
 */
export const CATEGORY_PRESETS: Record<CategoryKind, string[]> = {
  task: ['בית', 'ילדים', 'קניות', 'עבודה', 'בריאות', 'כספים', 'רכב', 'לימודים'],
  event: ['משפחה', 'ילדים', 'בית', 'עבודה', 'בריאות', 'לימודים', 'חברים'],
  expense: ['מזון', 'סופר', 'תחבורה', 'פנאי', 'בית', 'בריאות', 'חינוך', 'ביגוד', 'חשבונות'],
};

export const CATEGORY_MAX_LENGTH = 30;

/** Collapses repeated whitespace and trims, so "  בית   שלי " and "בית שלי" match. */
export const normalizeCategoryName = (raw: string): string =>
  raw.replace(/\s+/g, ' ').trim();

/**
 * Presets first, then the family's own additions, with case-insensitive
 * duplicates removed so the same category never shows up twice.
 */
export const mergeCategories = (presets: string[], custom: string[]): string[] => {
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const candidate of [...presets, ...custom]) {
    const name = normalizeCategoryName(candidate);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    merged.push(name);
  }

  return merged;
};

/** Finds the option matching a value, ignoring case and extra spaces. */
export const matchCategory = (options: string[], value: string): string | undefined => {
  const key = normalizeCategoryName(value).toLowerCase();
  if (!key) return undefined;
  return options.find((option) => option.toLowerCase() === key);
};
