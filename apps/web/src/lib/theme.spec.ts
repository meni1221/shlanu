import { describe, expect, it } from 'vitest';
import { resolveTheme } from './theme';

describe('resolveTheme', () => {
  it('keeps an explicit light preference on a dark system', () => {
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('keeps an explicit dark preference on a light system', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('follows the system in system mode', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});
