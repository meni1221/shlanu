import type { CategoryKind, FamilyCategories } from './category.types';
import { CATEGORY_KINDS } from './families.constants';

/** Pure handling of a family's custom category lists. */

export const emptyCategories = (): FamilyCategories => ({ task: [], event: [], expense: [] });

/** One category name as stored: whitespace collapsed and trimmed. */
export const normalizeCategoryName = (rawName: string): string =>
  rawName.replace(/\s+/g, ' ').trim();

/** Turns whatever is stored in the JSON column into clean, deduplicated lists. */
export const readCategories = (value: unknown): FamilyCategories => {
  const categories = emptyCategories();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return categories;

  const record = value as Record<string, unknown>;
  for (const kind of CATEGORY_KINDS) {
    const stored = record[kind];
    if (!Array.isArray(stored)) continue;

    const seen = new Set<string>();
    for (const entry of stored) {
      if (typeof entry !== 'string') continue;
      const name = normalizeCategoryName(entry);
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      categories[kind].push(name);
    }
  }
  return categories;
};

/** The stored lists with `name` appended to its kind (a new object). */
export const withCategory = (
  categories: FamilyCategories,
  kind: CategoryKind,
  name: string
): FamilyCategories => ({ ...categories, [kind]: [...categories[kind], name] });

/** Whether the kind already holds this name, ignoring case. */
export const hasCategory = (
  categories: FamilyCategories,
  kind: CategoryKind,
  name: string
): boolean =>
  categories[kind].some((category) => category.toLowerCase() === name.toLowerCase());
