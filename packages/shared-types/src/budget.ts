// Budgets, expenses and the summaries computed from them.

import type { Currency } from './common';

export interface Budget {
  id: string;
  familyId: string;
  name: string;
  amount: number;
  currency: Currency;
  period: string;
  memberUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  familyId: string;
  amount: number;
  currency: Currency;
  category: string;
  description?: string;
  occurredAt: string;
  createdByUserId: string;
  spentByUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * The family's budget month. It starts on `startDay` (1–28), or later when the
 * owner reset the running cycle, and ends when the next one starts.
 */
export interface BudgetCycle {
  start: string;
  end: string;
  configuredStart: string;
  startDay: number;
  isManuallyReset: boolean;
}

/** One expense behind a member's cycle total. */
export interface MemberExpense {
  id: string;
  amount: number;
  currency: Currency;
  category: string;
  description?: string;
  occurredAt: string;
}

/** Totals for one family member's personal budgets. */
export interface PersonalBudgetSummary {
  userId: string;
  displayName: string;
  budgetTotal: number;
  spent: number;
  remaining: number;
  /** This member's expenses this cycle, newest first (up to 50). */
  expenses: MemberExpense[];
}

/** One rule-based, descriptive budget insight. Computed on the server. */
export interface BudgetInsight {
  kind:
    | 'overspend-forecast'
    | 'pace'
    | 'category-growth'
    | 'savings'
    | 'top-category'
    | 'large-expense'
    | 'busy-day';
  tone: 'positive' | 'warning' | 'neutral';
  text: string;
}

/** One category's share of a month's spending. */
export interface CategoryShare {
  category: string;
  amount: number;
  /** Share of the month's total, 0–100, one decimal. */
  percent: number;
}

/** The previous calendar month's spending, by category. */
export interface LastMonthSummary {
  start: string;
  end: string;
  total: number;
  categories: CategoryShare[];
}

/** `GET /api/v1/budget/summary`. */
export interface BudgetSummary {
  monthlyExpenses: number;
  budgetTotal: number;
  remaining: number;
  personalBudgets: PersonalBudgetSummary[];
  cycle: BudgetCycle;
  insights: BudgetInsight[];
  lastMonth: LastMonthSummary;
}
