import { useCallback, useState } from 'react';
import { useConsumeNewParam } from '../../hooks/useConsumeNewParam';
import type { Expense } from '../../lib/types';
import { useBudgetQueries } from './useBudgetQueries';
import { useBudgetMutations } from './useBudgetMutations';
import { useBudgetCycleActions } from './useBudgetCycleActions';

/**
 * Everything the budget screen needs from the server, composed from the
 * query, mutation and cycle hooks next to this file, plus the dialog state.
 * The page component only lays the pieces out.
 */
export const useBudgetPage = () => {
  const queries = useBudgetQueries();
  const [budgetFormOpen, setBudgetFormOpen] = useState(false);
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const openExpenseForm = useCallback(() => {
    setEditingExpense(null);
    setExpenseFormOpen(true);
  }, []);

  // A quick action arrives as `/app/budget?new=expense`: open that form at once.
  useConsumeNewParam('expense', openExpenseForm);

  const openEditExpense = useCallback((expense: Expense) => {
    setEditingExpense(expense);
    setExpenseFormOpen(true);
  }, []);

  const closeExpenseForm = useCallback(() => {
    setExpenseFormOpen(false);
    setEditingExpense(null);
  }, []);

  const mutations = useBudgetMutations({
    invalidate: queries.invalidate,
    onBudgetSaved: () => setBudgetFormOpen(false),
    onExpenseSaved: closeExpenseForm,
  });
  const cycle = useBudgetCycleActions(queries.summary);

  return {
    loadError: queries.loadError,
    retryLoad: queries.retryLoad,
    retryingLoad: queries.retryingLoad,
    members: queries.members,
    defaultCurrency: queries.defaultCurrency,
    canManageCycle: queries.canManageCycle,
    budgetFormOpen,
    setBudgetFormOpen,
    expenseFormOpen,
    setExpenseFormOpen,
    editingExpense,
    setEditingExpense,
    openExpenseForm,
    openEditExpense,
    closeExpenseForm,
    updateExpense: mutations.updateExpense,
    budgets: queries.budgets,
    expenses: queries.expenses,
    summary: queries.summary,
    isLoading: queries.isLoading,
    fetchNextPage: queries.fetchNextPage,
    hasNextPage: queries.hasNextPage,
    isFetchingNextPage: queries.isFetchingNextPage,
    createBudget: mutations.createBudget,
    deleteBudget: mutations.deleteBudget,
    createExpense: mutations.createExpense,
    deleteExpense: mutations.deleteExpense,
    exportExpenses: mutations.exportExpenses,
    updateCycle: cycle.updateCycle,
    resetCycle: cycle.resetCycle,
    undoReset: cycle.undoReset,
    changeStartDay: cycle.changeStartDay,
    resetCurrentCycle: cycle.resetCurrentCycle,
    undoCurrentReset: cycle.undoCurrentReset,
  };
};
