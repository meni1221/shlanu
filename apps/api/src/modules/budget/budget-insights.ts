/**
 * Rule-based budget insights.
 *
 * No external AI and no data leaves the server: a handful of deterministic
 * rules over the current cycle's expenses, compared with the same elapsed
 * stretch of the previous cycle, phrased descriptively in Hebrew. The rules
 * only describe what already happened; they never give financial advice.
 */

export type BudgetInsightTone = 'positive' | 'warning' | 'neutral';

export interface BudgetInsight {
  kind:
    | 'overspend-forecast'
    | 'pace'
    | 'category-growth'
    | 'savings'
    | 'top-category'
    | 'large-expense'
    | 'busy-day';
  tone: BudgetInsightTone;
  text: string;
}

export interface InsightExpense {
  amount: number;
  category: string;
  description?: string | null;
  occurredAt: Date;
}

export interface BudgetInsightsInput {
  /** Expenses of the running cycle, from its start until now. */
  current: InsightExpense[];
  /** Expenses of the previous cycle over the same elapsed stretch. */
  previous: InsightExpense[];
  /** Shared monthly budget total; 0 when none is set. */
  budgetTotal: number;
  cycleStart: Date;
  cycleEnd: Date;
  now: Date;
  currency: string;
  timeZone: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_INSIGHTS = 4;

const sum = (expenses: InsightExpense[]): number =>
  expenses.reduce((total, expense) => total + expense.amount, 0);

const byCategory = (expenses: InsightExpense[]): Map<string, number> => {
  const totals = new Map<string, number>();
  for (const expense of expenses) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount);
  }
  return totals;
};

const money = (amount: number, currency: string): string =>
  new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

const percent = (value: number): string => `${Math.round(value)}%`;

const WEEKDAYS = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];

const weekdayInZone = (date: Date, timeZone: string): number => {
  const name = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(date);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(name);
};

/** Insights ordered by importance, at most four, empty when data is thin. */
export const buildBudgetInsights = (input: BudgetInsightsInput): BudgetInsight[] => {
  const { current, previous, budgetTotal, cycleStart, cycleEnd, now, currency, timeZone } = input;
  const insights: BudgetInsight[] = [];

  if (current.length < 3) return insights;

  const spent = sum(current);
  const previousSpent = sum(previous);
  const cycleMs = Math.max(cycleEnd.getTime() - cycleStart.getTime(), DAY_MS);
  const elapsedMs = Math.min(Math.max(now.getTime() - cycleStart.getTime(), 0), cycleMs);
  const elapsedDays = Math.max(elapsedMs / DAY_MS, 1);
  const cycleDays = cycleMs / DAY_MS;
  const elapsedShare = elapsedMs / cycleMs;

  if (budgetTotal > 0) {
    const usedShare = spent / budgetTotal;
    const dailyPace = spent / elapsedDays;
    const projected = dailyPace * cycleDays;

    if (spent > budgetTotal) {
      insights.push({
        kind: 'overspend-forecast',
        tone: 'warning',
        text: `ההוצאות במחזור כבר עברו את התקציב ב-${money(spent - budgetTotal, currency)}.`,
      });
    } else if (projected > budgetTotal * 1.05 && elapsedShare > 0.15) {
      const daysLeft = Math.max(Math.floor((budgetTotal - spent) / dailyPace), 0);
      insights.push({
        kind: 'overspend-forecast',
        tone: 'warning',
        text: `בקצב ההוצאות הנוכחי התקציב צפוי להיגמר בעוד כ-${daysLeft} ימים, לפני סוף המחזור.`,
      });
    } else if (elapsedShare > 0.25) {
      insights.push({
        kind: 'pace',
        tone: usedShare <= elapsedShare ? 'positive' : 'neutral',
        text: `נוצלו ${percent(usedShare * 100)} מהתקציב, בזמן שעברו ${percent(elapsedShare * 100)} מהמחזור.`,
      });
    }
  }

  const currentByCategory = byCategory(current);
  const previousByCategory = byCategory(previous);

  let growth: { category: string; ratio: number; diff: number } | null = null;
  for (const [category, amount] of currentByCategory) {
    const before = previousByCategory.get(category) ?? 0;
    if (before <= 0 || amount - before < 50) continue;
    const ratio = amount / before;
    if (ratio >= 1.3 && (!growth || ratio > growth.ratio)) {
      growth = { category, ratio, diff: amount - before };
    }
  }
  if (growth) {
    insights.push({
      kind: 'category-growth',
      tone: 'warning',
      text: `ההוצאות על ${growth.category} גדלו ב-${percent((growth.ratio - 1) * 100)} לעומת אותו שלב במחזור הקודם (${money(growth.diff, currency)} יותר).`,
    });
  }

  if (previousSpent > 0 && spent < previousSpent * 0.9 && previousSpent - spent >= 50) {
    insights.push({
      kind: 'savings',
      tone: 'positive',
      text: `הוצאתם ${money(previousSpent - spent, currency)} פחות מאשר באותו שלב במחזור הקודם.`,
    });
  }

  const [topCategory, topAmount] = [...currentByCategory.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (topCategory && spent > 0 && topAmount / spent >= 0.3) {
    insights.push({
      kind: 'top-category',
      tone: 'neutral',
      text: `${topCategory} היא הקטגוריה הגדולה במחזור: ${money(topAmount, currency)}, ${percent((topAmount / spent) * 100)} מכל ההוצאות.`,
    });
  }

  const largest = [...current].sort((a, b) => b.amount - a.amount)[0];
  const average = spent / current.length;
  if (largest && current.length >= 5 && largest.amount >= average * 4 && largest.amount >= 200) {
    const label = largest.description?.trim() || largest.category;
    insights.push({
      kind: 'large-expense',
      tone: 'neutral',
      text: `ההוצאה הבודדת הגדולה במחזור היא ${label} בסך ${money(largest.amount, currency)}.`,
    });
  }

  const byWeekday = new Array<number>(7).fill(0);
  for (const expense of current) {
    byWeekday[weekdayInZone(expense.occurredAt, timeZone)] += expense.amount;
  }
  const busiest = byWeekday.indexOf(Math.max(...byWeekday));
  if (spent > 0 && byWeekday[busiest] / spent >= 0.35 && elapsedDays >= 7) {
    insights.push({
      kind: 'busy-day',
      tone: 'neutral',
      text: `${WEEKDAYS[busiest]} הוא היום עם הכי הרבה הוצאות במחזור: ${money(byWeekday[busiest], currency)}.`,
    });
  }

  return insights.slice(0, MAX_INSIGHTS);
};
