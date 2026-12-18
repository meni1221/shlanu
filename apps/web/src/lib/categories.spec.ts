import { describe, expect, it } from 'vitest';
import {
  CATEGORY_MAX_LENGTH,
  CATEGORY_PRESETS,
  matchCategory,
  mergeCategories,
  normalizeCategoryName,
} from './categories';

describe('categories', () => {
  it('offers a non-empty, duplicate-free preset list for every kind', () => {
    for (const presets of Object.values(CATEGORY_PRESETS)) {
      expect(presets.length).toBeGreaterThan(3);
      expect(mergeCategories(presets, [])).toEqual(presets);
    }
  });

  it('normalizes whitespace and case when merging custom categories after presets', () => {
    const merged = mergeCategories(
      ['בית', 'ילדים'],
      ['  בית  ', 'גינון', 'ילדים', 'גינון', 'גינון  שלי'],
    );
    expect(merged).toEqual(['בית', 'ילדים', 'גינון', 'גינון שלי']);
  });

  it('matches options ignoring case and repeated spaces', () => {
    expect(matchCategory(['בית', 'Garden'], '  garden ')).toBe('Garden');
    expect(matchCategory(['בית'], 'גינון')).toBeUndefined();
    expect(matchCategory(['בית'], '   ')).toBeUndefined();
  });

  it('keeps names within the server limit', () => {
    expect(CATEGORY_MAX_LENGTH).toBe(30);
    expect(normalizeCategoryName('   ')).toBe('');
  });
});
