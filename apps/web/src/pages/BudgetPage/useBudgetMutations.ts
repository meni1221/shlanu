import { useMutation } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { saveFile } from '../../lib/download';
import { useToast } from '../../hooks/useToast';
import type { BudgetFormData, ExpenseFormData } from './schemas';
import { BUDGET_PAGE_TEXT } from './constants';

interface BudgetMutationsOptions {
  invalidate: () => void;
  onBudgetSaved: () => void;
  onExpenseSaved: () => void;
}

/** Every budget/expense write on the budget screen, each with its toast. */
export const useBudgetMutations = ({
  invalidate,
  onBudgetSaved,
  onExpenseSaved,
}: BudgetMutationsOptions) => {
  const toast = useToast();

  const createBudget = useMutation({
    mutationFn: (values: BudgetFormData) => api.post('/api/v1/budget', values),
    onSuccess: () => {
      invalidate();
      onBudgetSaved();
      toast.success(BUDGET_PAGE_TEXT.budgetSaved);
    },
    onError: (error) => toast.error(BUDGET_PAGE_TEXT.budgetSaveFailed, errorMessage(error)),
  });

  const deleteBudget = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/budget/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(BUDGET_PAGE_TEXT.budgetDeleted);
    },
    onError: (error) => toast.error(BUDGET_PAGE_TEXT.budgetDeleteFailed, errorMessage(error)),
  });

  const createExpense = useMutation({
    mutationFn: (values: ExpenseFormData) =>
      api.post('/api/v1/budget/expenses', {
        ...values,
        description: values.description?.trim() || undefined,
        occurredAt: new Date(values.occurredAt).toISOString(),
      }),
    onSuccess: () => {
      invalidate();
      onExpenseSaved();
      toast.success(BUDGET_PAGE_TEXT.expenseAdded);
    },
    onError: (error) => toast.error(BUDGET_PAGE_TEXT.expenseAddFailed, errorMessage(error)),
  });

  const updateExpense = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ExpenseFormData }) =>
      api.patch(`/api/v1/budget/expenses/${id}`, {
        ...values,
        description: values.description?.trim() || null,
        occurredAt: new Date(values.occurredAt).toISOString(),
      }),
    onSuccess: () => {
      invalidate();
      onExpenseSaved();
      toast.success(BUDGET_PAGE_TEXT.expenseUpdated);
    },
    onError: (error) => toast.error(BUDGET_PAGE_TEXT.expenseUpdateFailed, errorMessage(error)),
  });

  const deleteExpense = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/budget/expenses/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(BUDGET_PAGE_TEXT.expenseDeleted);
    },
    onError: (error) => toast.error(BUDGET_PAGE_TEXT.expenseDeleteFailed, errorMessage(error)),
  });

  const exportExpenses = useMutation({
    mutationFn: () => api.download('/api/v1/budget/expenses/export'),
    onSuccess: (file) => {
      saveFile(file);
      toast.success(BUDGET_PAGE_TEXT.exportDone);
    },
    onError: (error) => toast.error(BUDGET_PAGE_TEXT.exportFailed, errorMessage(error)),
  });

  return {
    createBudget,
    deleteBudget,
    createExpense,
    updateExpense,
    deleteExpense,
    exportExpenses,
  };
};
