import { buildBudgetInsights, type InsightExpense } from './budget-insights';

const cycleStart = new Date('2026-12-01T00:00:00Z');
const cycleEnd = new Date('2027-01-01T00:00:00Z');
const now = new Date('2026-12-16T00:00:00Z');

const expense = (amount: number, category: string, day: number, description?: string): InsightExpense => ({
  amount,
  category,
  description,
  occurredAt: new Date(Date.UTC(2026, 11, day)),
});

const build = (current: InsightExpense[], previous: InsightExpense[] = [], budgetTotal = 0) =>
  buildBudgetInsights({
    current,
    previous,
    budgetTotal,
    cycleStart,
    cycleEnd,
    now,
    currency: 'ILS',
    timeZone: 'Asia/Jerusalem',
  });

describe('buildBudgetInsights', () => {
  it('returns nothing when there is too little data', () => {
    expect(build([expense(100, 'מזון', 2)])).toEqual([]);
  });

  it('forecasts running out of budget at the current pace', () => {
    const current = [expense(900, 'מזון', 2), expense(900, 'מזון', 5), expense(900, 'מזון', 9)];
    const insights = build(current, [], 4000);
    expect(insights[0].kind).toBe('overspend-forecast');
    expect(insights[0].tone).toBe('warning');
  });

  it('reports budget use against cycle progress when on pace', () => {
    const current = [expense(300, 'מזון', 2), expense(300, 'מזון', 5), expense(300, 'תחבורה', 9)];
    const insights = build(current, [], 4000);
    expect(insights.some((insight) => insight.kind === 'pace')).toBe(true);
  });

  it('flags the category that grew most against the previous cycle', () => {
    const current = [expense(800, 'מזון', 2), expense(200, 'תחבורה', 5), expense(200, 'בית', 9)];
    const previous = [expense(400, 'מזון', 2), expense(200, 'תחבורה', 5), expense(200, 'בית', 9)];
    const insights = build(current, previous);
    const growth = insights.find((insight) => insight.kind === 'category-growth');
    expect(growth?.text).toContain('מזון');
    expect(growth?.text).toContain('100%');
  });

  it('celebrates spending less than the previous cycle', () => {
    const current = [expense(300, 'מזון', 2), expense(300, 'תחבורה', 5), expense(300, 'בית', 9)];
    const previous = [expense(600, 'מזון', 2), expense(600, 'תחבורה', 5), expense(600, 'בית', 9)];
    const insights = build(current, previous);
    expect(insights.some((insight) => insight.kind === 'savings' && insight.tone === 'positive')).toBe(true);
  });

  it('names the leading category and a single large expense', () => {
    const current = [
      expense(2000, 'דיור', 2, 'שכירות'),
      expense(100, 'מזון', 3),
      expense(100, 'מזון', 5),
      expense(100, 'תחבורה', 7),
      expense(100, 'בית', 9),
    ];
    const insights = build(current);
    expect(insights.some((insight) => insight.kind === 'top-category')).toBe(true);
    const large = insights.find((insight) => insight.kind === 'large-expense');
    expect(large?.text).toContain('שכירות');
  });

  it('never returns more than four insights', () => {
    const current = [
      expense(2000, 'דיור', 2, 'שכירות'),
      expense(800, 'מזון', 2),
      expense(100, 'מזון', 9),
      expense(100, 'תחבורה', 9),
      expense(100, 'בית', 16),
    ];
    const previous = [expense(400, 'מזון', 2), expense(3000, 'דיור', 2)];
    expect(build(current, previous, 3000).length).toBeLessThanOrEqual(4);
  });
});
