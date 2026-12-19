import { zonedMidnight, zonedParts } from '../../time/zoned-time';

/**
 * The monthly expense summary.
 *
 * Once a month the family hears where the money went: last month's total
 * and each category's share of it, in percent. The same numbers draw the
 * donut on the budget page, so the notification and the chart never
 * disagree. Pure arithmetic, no external service, nothing leaves the server.
 */

/** The notification type the monthly summary is stored and pushed under. */
export const MONTHLY_SUMMARY_TYPE = 'MONTHLY_SUMMARY';

/** Categories shown before the rest fold into "אחר". */
const MAX_CATEGORIES = 6;

export interface CategoryShare {
  category: string;
  amount: number;
  /** Share of the month's total, 0–100, one decimal. */
  percent: number;
}

export interface MonthlySummary {
  total: number;
  categories: CategoryShare[];
}

/**
 * Totals per category, largest first, each with its percentage of the
 * month. Beyond the top categories the rest fold into one "אחר" slice, so
 * the percentages still add up to the whole month.
 */
export const summarizeCategories = (
  expenses: Array<{ amount: number; category: string }>
): MonthlySummary => {
  const byCategory = new Map<string, number>();
  for (const expense of expenses) {
    byCategory.set(expense.category, (byCategory.get(expense.category) ?? 0) + expense.amount);
  }

  const sorted = [...byCategory.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const total = sorted.reduce((sum, entry) => sum + entry.amount, 0);
  if (total <= 0) return { total: 0, categories: [] };

  const head = sorted.slice(0, MAX_CATEGORIES - 1);
  const rest = sorted.slice(MAX_CATEGORIES - 1);
  const folded =
    rest.length > 0
      ? [...head, { category: 'אחר', amount: rest.reduce((sum, entry) => sum + entry.amount, 0) }]
      : head;

  return {
    total,
    categories: folded.map((entry) => ({
      ...entry,
      percent: Math.round((entry.amount / total) * 1000) / 10,
    })),
  };
};

export interface MonthBounds {
  start: Date;
  end: Date;
}

/** The previous calendar month in the family's timezone, as a UTC range. */
export const previousMonthBounds = (now: Date, timeZone: string): MonthBounds => {
  const local = zonedParts(now, timeZone);
  const previous = new Date(Date.UTC(local.year, local.month - 2, 1));

  return {
    start: zonedMidnight(
      previous.getUTCFullYear(),
      previous.getUTCMonth() + 1,
      1,
      timeZone
    ),
    end: zonedMidnight(local.year, local.month, 1, timeZone),
  };
};

/** "דצמבר 2026" — the month a summary is about, in Hebrew. */
export const monthLabel = (monthStart: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('he-IL', {
    timeZone,
    month: 'long',
    year: 'numeric',
  }).format(monthStart);

const CURRENCY_SYMBOLS: Record<string, string> = {
  ILS: '₪',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

const money = (amount: number, currency: string): string => {
  const formatted = new Intl.NumberFormat('he-IL', {
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
  return `${formatted}${CURRENCY_SYMBOLS[currency] ?? ` ${currency}`}`;
};

export interface MonthlySummaryMessage {
  title: string;
  message: string;
}

/** The notification text: total first, then every category with its share. */
export const buildMonthlySummaryMessage = (input: {
  label: string;
  total: number;
  categories: CategoryShare[];
  currency: string;
}): MonthlySummaryMessage => {
  const shares = input.categories
    .map(
      (entry) =>
        `${entry.category} ${entry.percent}% · ${money(entry.amount, input.currency)}`
    )
    .join('\n');

  return {
    title: `סיכום הוצאות · ${input.label}`,
    message: `ב${input.label} הוצאתם ${money(input.total, input.currency)}.\n${shares}`,
  };
};
