import type { BudgetCycle } from './budget-cycle';
import { BUDGET_DEFAULT_PERIOD, PERSONAL_BUDGET_EXPENSE_LIMIT } from './budget.constants';

/** Pure shaping of the budget summary the service queries for. */

export interface SummaryBudget {
  amount: number;
  period: string;
  memberUserId: string | null;
}

export interface SummaryExpense {
  id: string;
  amount: number;
  currency: string;
  category: string;
  description: string | null;
  occurredAt: Date;
  spentByUserId: string | null;
}

export interface SummaryMembership {
  userId: string;
  role: string;
  joinedAt: Date;
  user: { displayName: string };
}

export const serializeCycle = (cycle: BudgetCycle) => ({
  start: cycle.start.toISOString(),
  end: cycle.end.toISOString(),
  configuredStart: cycle.configuredStart.toISOString(),
  startDay: cycle.startDay,
  isManuallyReset: cycle.isManuallyReset,
});

/** The family-wide monthly budget: monthly rows that belong to nobody. */
export const familyBudgetTotal = (budgets: SummaryBudget[]): number =>
  budgets
    .filter((budget) => budget.period === BUDGET_DEFAULT_PERIOD && !budget.memberUserId)
    .reduce((total, budget) => total + budget.amount, 0);

/**
 * One card per member, owners first then by joining order, each with their
 * personal monthly budget, what they spent this cycle and the expenses
 * behind that total (newest first, capped).
 */
export const buildPersonalBudgets = (
  memberships: SummaryMembership[],
  budgets: SummaryBudget[],
  spentByMember: { spentByUserId: string | null; _sum: { amount: number | null } }[],
  currentExpenses: SummaryExpense[]
) => {
  const spentMap = new Map<string, number>();
  for (const entry of spentByMember) {
    if (entry.spentByUserId) {
      spentMap.set(entry.spentByUserId, entry._sum.amount ?? 0);
    }
  }

  return [...memberships]
    .sort((a, b) => {
      const ownerDiff = (a.role === 'OWNER' ? 0 : 1) - (b.role === 'OWNER' ? 0 : 1);
      if (ownerDiff !== 0) return ownerDiff;
      return a.joinedAt.getTime() - b.joinedAt.getTime();
    })
    .map((membership) => {
      const personalBudgetTotal = budgets
        .filter(
          (budget) =>
            budget.period === BUDGET_DEFAULT_PERIOD && budget.memberUserId === membership.userId
        )
        .reduce((total, budget) => total + budget.amount, 0);
      const spent = spentMap.get(membership.userId) ?? 0;

      return {
        userId: membership.userId,
        displayName: membership.user.displayName,
        budgetTotal: personalBudgetTotal,
        spent,
        remaining: personalBudgetTotal - spent,
        // What this person spent on this cycle, newest first, so their
        // card can open into the actual expenses behind the total.
        expenses: currentExpenses
          .filter((expense) => expense.spentByUserId === membership.userId)
          .slice(0, PERSONAL_BUDGET_EXPENSE_LIMIT)
          .map((expense) => ({
            id: expense.id,
            amount: expense.amount,
            currency: expense.currency,
            category: expense.category,
            description: expense.description ?? undefined,
            occurredAt: expense.occurredAt.toISOString(),
          })),
      };
    });
};
