import { useCallback, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { saveFile } from '../../lib/download';
import { useCurrentFamily, useFamilyMembers } from '../../hooks/useFamily';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import {
  useResetBudgetCycle,
  useUndoBudgetCycleReset,
  useUpdateBudgetCycle,
} from '../../hooks/useBudgetCycle';
import type { Budget, BudgetSummary, Currency, Expense, Page } from '../../lib/types';
import type { BudgetFormData, ExpenseFormData } from './schemas';
import { t } from '../../lib/i18n';
import { useConsumeNewParam } from '../../hooks/useConsumeNewParam';

const EXPENSES_PAGE_SIZE = 30;

const fetchExpensePage = async (offset: number): Promise<Page<Expense>> => {
  const params = new URLSearchParams({
    limit: String(EXPENSES_PAGE_SIZE),
    offset: String(offset),
  });
  return api.get<Page<Expense>>(`/api/v1/budget/expenses?${params.toString()}`);
};

/**
 * Everything the budget screen needs from the server: the budgets, the
 * expenses (paged), the cycle summary and every mutation, with its toast.
 * The page component only lays the pieces out.
 */
export const useBudgetPage = () => {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: family } = useCurrentFamily();
  const { data: members } = useFamilyMembers();
  const defaultCurrency: Currency = family?.defaultCurrency ?? 'ILS';
  const canManageCycle =
    members?.some((member) => member.isYou && member.role === 'OWNER') ?? false;

  const [budgetFormOpen, setBudgetFormOpen] = useState(false);
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  // A quick action arrives as `/app/budget?new=expense`: open that form at once.
  const openExpenseFromLink = useCallback(() => {
    setEditingExpense(null);
    setExpenseFormOpen(true);
  }, []);
  useConsumeNewParam('expense', openExpenseFromLink);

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

  const createBudget = useMutation({
    mutationFn: (values: BudgetFormData) => api.post('/api/v1/budget', values),
    onSuccess: () => {
      invalidate();
      setBudgetFormOpen(false);
      toast.success(t('התקציב נשמר'));
    },
    onError: (error) => toast.error(t('שמירת התקציב נכשלה'), errorMessage(error)),
  });

  const deleteBudget = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/budget/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(t('התקציב נמחק'));
    },
    onError: (error) => toast.error(t('מחיקת התקציב נכשלה'), errorMessage(error)),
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
      setExpenseFormOpen(false);
      setEditingExpense(null);
      toast.success(t('ההוצאה נוספה'));
    },
    onError: (error) => toast.error(t('הוספת ההוצאה נכשלה'), errorMessage(error)),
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
      setExpenseFormOpen(false);
      setEditingExpense(null);
      toast.success(t('ההוצאה עודכנה'));
    },
    onError: (error) => toast.error(t('עריכת ההוצאה נכשלה'), errorMessage(error)),
  });

  const deleteExpense = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/budget/expenses/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(t('ההוצאה נמחקה'));
    },
    onError: (error) => toast.error(t('מחיקת ההוצאה נכשלה'), errorMessage(error)),
  });

  const exportExpenses = useMutation({
    mutationFn: () => api.download('/api/v1/budget/expenses/export'),
    onSuccess: (file) => {
      saveFile(file);
      toast.success(t('קובץ האקסל הורד'));
    },
    onError: (error) => toast.error(t('הייצוא נכשל'), errorMessage(error)),
  });

  const updateCycle = useUpdateBudgetCycle();
  const resetCycle = useResetBudgetCycle();
  const undoReset = useUndoBudgetCycleReset();

  const changeStartDay = (day: number) => {
    if (day === summary?.cycle.startDay) return;

    updateCycle.mutate(day, {
      onSuccess: () => toast.success(t('יום האיפוס עודכן')),
      onError: (error) => toast.error(t('עדכון יום האיפוס נכשל'), errorMessage(error)),
    });
  };

  const resetCurrentCycle = async () => {
    const ok = await confirm({
      title: t('לאפס את המחזור הנוכחי?'),
      description: t(
        'הסיכום וההוצאות יתחילו להיספר מאפס מעכשיו. ההוצאות עצמן נשמרות בהיסטוריה, ואפשר לבטל את האיפוס.',
      ),
      confirmLabel: t('איפוס המחזור'),
    });
    if (!ok) return;

    resetCycle.mutate(undefined, {
      onSuccess: () => toast.success(t('המחזור אופס')),
      onError: (error) => toast.error(t('איפוס המחזור נכשל'), errorMessage(error)),
    });
  };

  const undoCurrentReset = () => {
    undoReset.mutate(undefined, {
      onSuccess: () => toast.success(t('האיפוס בוטל')),
      onError: (error) => toast.error(t('ביטול האיפוס נכשל'), errorMessage(error)),
    });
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
    loadError: Boolean(loadError),
    retryLoad,
    retryingLoad: budgetsFetching || expensesFetching || summaryFetching,
    members: members ?? [],
    defaultCurrency,
    canManageCycle,
    budgetFormOpen,
    setBudgetFormOpen,
    expenseFormOpen,
    setExpenseFormOpen,
    editingExpense,
    setEditingExpense,
    updateExpense,
    budgets: budgets ?? [],
    expenses,
    summary,
    isLoading: budgetsLoading || expensesLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    createBudget,
    deleteBudget,
    createExpense,
    deleteExpense,
    exportExpenses,
    updateCycle,
    resetCycle,
    undoReset,
    changeStartDay,
    resetCurrentCycle,
    undoCurrentReset,
  };
};
