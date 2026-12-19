import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useCurrentFamily, useFamilyMembers } from '../../hooks/useFamily';
import type { Budget, BudgetSummary, Currency, Expense, Page } from '../../lib/types';
import { EXPENSES_PAGE_SIZE } from './constants';

const fetchExpensePage = async (offset: number): Promise<Page<Expense>> => {
  const params = new URLSearchParams({
    limit: String(EXPENSES_PAGE_SIZE),
    offset: String(offset),
  });
  return api.get<Page<Expense>>(`/api/v1/budget/expenses?${params.toString()}`);
};

/**
 * The budget screen's reads: the budgets, the expenses (paged) and the cycle
 * summary, plus the family context they are shown in. Mutations live in
 * useBudgetMutations; both share the invalidation below.
 */
export const useBudgetQueries = () => {
  const client = useQueryClient();
  const { data: family } = useCurrentFamily();
  const { data: members } = useFamilyMembers();
  const defaultCurrency: Currency = family?.defaultCurrency ?? 'ILS';
  const canManageCycle =
    members?.some((member) => member.isYou && member.role === 'OWNER') ?? false;

  const {
    data: budgets,
    isLoading: budgetsLoading,
    error: budgetsError,
    refetch: refetchBudgets,
    isFetching: budgetsFetching,
  } = useQuery({
    queryKey: ['budget'],
    queryFn: async () => (await api.get<{ data: Budget[] }>('/api/v1/budget')).data ?? [],
  });

  const {
    data: expensePages,
    isLoading: expensesLoading,
    error: expensesError,
    refetch: refetchExpenses,
    isFetching: expensesFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['budget', 'expenses'],
    queryFn: ({ pageParam }) => fetchExpensePage(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length * EXPENSES_PAGE_SIZE : undefined,
  });

  const expenses = expensePages?.pages.flatMap((page) => page.data) ?? [];

  // The totals cover every expense of the cycle, not only the pages the
  // browser has loaded, so they are asked for rather than added up here.
  const {
    data: summary,
    error: summaryError,
    refetch: refetchSummary,
    isFetching: summaryFetching,
  } = useQuery({
    queryKey: ['budget', 'summary'],
    queryFn: async () => (await api.get<{ data: BudgetSummary }>('/api/v1/budget/summary')).data,
  });

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ['budget'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  // A failed first load must not look like an empty budget with zeros:
  // the page shows a retry state instead.
  const loadError =
    (budgetsError && !budgets) || (expensesError && !expensePages) || (summaryError && !summary);
  const retryLoad = () => {
    if (budgetsError) void refetchBudgets();
    if (expensesError) void refetchExpenses();
    if (summaryError) void refetchSummary();
  };

  return {
    invalidate,
    members: members ?? [],
    defaultCurrency,
    canManageCycle,
    budgets: budgets ?? [],
    expenses,
    summary,
    isLoading: budgetsLoading || expensesLoading,
    loadError: Boolean(loadError),
    retryLoad,
    retryingLoad: budgetsFetching || expensesFetching || summaryFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  };
};
