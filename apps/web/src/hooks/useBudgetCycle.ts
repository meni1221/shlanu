import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { BudgetSummary } from '../lib/types';

const invalidateBudget = (client: QueryClient): void => {
  void client.invalidateQueries({ queryKey: ['budget'] });
  void client.invalidateQueries({ queryKey: ['dashboard'] });
};

/** Moves the day of the month the budget cycle starts on. */
export const useUpdateBudgetCycle = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (budgetStartDay: number) =>
      api.patch<{ data: BudgetSummary }>('/api/v1/budget/cycle', {
        budgetStartDay,
      }),
    onSuccess: () => invalidateBudget(client),
  });
};

/** Starts the running cycle again from now, without deleting expenses. */
export const useResetBudgetCycle = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => api.post<{ data: BudgetSummary }>('/api/v1/budget/cycle/reset'),
    onSuccess: () => invalidateBudget(client),
  });
};

/** Returns to the configured start day after a manual reset. */
export const useUndoBudgetCycleReset = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => api.del<{ data: BudgetSummary }>('/api/v1/budget/cycle/reset'),
    onSuccess: () => invalidateBudget(client),
  });
};
