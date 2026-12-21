// Locale, currency and category primitives shared by every domain.

export type Locale = 'he' | 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ru' | 'pt-BR';

export type Direction = 'rtl' | 'ltr';

export type Currency = 'ILS' | 'USD' | 'EUR' | 'GBP';

/** The three places a category can be attached to something. */
export type CategoryKind = 'task' | 'event' | 'expense';

/** Custom categories a family added on top of the built-in presets. */
export interface FamilyCategories {
  task: string[];
  event: string[];
  expense: string[];
}
