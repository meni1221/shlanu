import { describe, expect, it } from 'vitest';
import {
  buildMonthlySummaryMessage,
  monthLabel,
  previousMonthBounds,
  summarizeCategories,
} from './monthly-summary';

describe('summarizeCategories', () => {
  it('totals per category with percentages, largest first', () => {
    const summary = summarizeCategories([
      { amount: 300, category: 'מזון' },
      { amount: 100, category: 'תחבורה' },
      { amount: 600, category: 'מזון' },
    ]);

    expect(summary.total).toBe(1000);
    expect(summary.categories).toEqual([
      { category: 'מזון', amount: 900, percent: 90 },
      { category: 'תחבורה', amount: 100, percent: 10 },
    ]);
  });

  it('folds the tail into אחר so the shares still cover the month', () => {
    const expenses = Array.from({ length: 9 }, (_, index) => ({
      amount: 100 - index * 10,
      category: `קטגוריה ${index}`,
    }));

    const summary = summarizeCategories(expenses);

    expect(summary.categories).toHaveLength(6);
    expect(summary.categories.at(-1)?.category).toBe('אחר');
    const percentSum = summary.categories.reduce((sum, entry) => sum + entry.percent, 0);
    expect(percentSum).toBeGreaterThan(99);
    expect(percentSum).toBeLessThan(101);
  });

  it('answers an empty month with zeroes, not NaN', () => {
    expect(summarizeCategories([])).toEqual({ total: 0, categories: [] });
  });
});

describe('previousMonthBounds', () => {
  it('is the previous calendar month in the family timezone', () => {
    // 2027-01-01 07:00 in Jerusalem is still 2026 in UTC.
    const now = new Date('2027-01-01T05:00:00.000Z');
    const bounds = previousMonthBounds(now, 'Asia/Jerusalem');

    expect(bounds.start.toISOString()).toBe('2026-11-30T22:00:00.000Z');
    expect(bounds.end.toISOString()).toBe('2026-12-31T22:00:00.000Z');
    expect(monthLabel(bounds.start, 'Asia/Jerusalem')).toContain('דצמבר');
  });
});

describe('buildMonthlySummaryMessage', () => {
  it('leads with the total and lists every share', () => {
    const message = buildMonthlySummaryMessage({
      label: 'דצמבר 2026',
      total: 1000,
      categories: [
        { category: 'מזון', amount: 900, percent: 90 },
        { category: 'תחבורה', amount: 100, percent: 10 },
      ],
      currency: 'ILS',
    });

    expect(message.title).toContain('דצמבר 2026');
    expect(message.message).toContain('1,000₪');
    expect(message.message).toContain('מזון 90%');
    expect(message.message).toContain('תחבורה 10%');
  });
});
