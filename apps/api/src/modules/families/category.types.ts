/**
 * Category shapes for the family-scoped custom category API.
 *
 * These mirror `@shlanu/shared-types`, but the API image builds from the
 * `apps/api` Docker context, where the workspace package is not available, so
 * the API keeps its own copy instead of importing across the monorepo.
 */

/** The three places a category can be attached to something. */
export type CategoryKind = 'task' | 'event' | 'expense';

/** Custom categories a family added on top of the built-in presets. */
export interface FamilyCategories {
  task: string[];
  event: string[];
  expense: string[];
}
