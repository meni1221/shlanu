import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconPlus, IconWallet } from '@tabler/icons-react';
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
import LoadMore from '../../components/ui/LoadMore';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import type { Budget, BudgetSummary, Currency, Expense, Page } from '../../lib/types';
import BudgetSummaryCards from './BudgetSummary';
import BudgetCycleCard from './BudgetCycleCard';
import BudgetList from './BudgetList';
import ExpenseList from './ExpenseList';
import BudgetFormModal from './BudgetFormModal';
import ExpenseFormModal from './ExpenseFormModal';
import type { BudgetFormData, ExpenseFormData } from './schemas';

const EXPENSES_PAGE_SIZE = 30;

const fetchExpensePage = async (offset: number): Promise<Page<Expense>> => {
  const params = new URLSearchParams({
    limit: String(EXPENSES_PAGE_SIZE),
    offset: String(offset),
  });
  return api.get<Page<Expense>>(`/api/v1/budget/expenses?${params.toString()}`);
};

/**
 * The family budget: what was budgeted, what was spent this cycle, and the two
 * dialogs that add to either list. The pieces live next to this file.
 */
const BudgetPage = () => {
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

  const { data: budgets, isLoading: budgetsLoading } = useQuery({
    queryKey: ['budget'],
    queryFn: async () => (await api.get<{ data: Budget[] }>('/api/v1/budget')).data ?? [],
  });

  const {
    data: expensePages,
    isLoading: expensesLoading,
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
  const { data: summary } = useQuery({
    queryKey: ['budget', 'summary'],
    queryFn: async () =>
      (await api.get<{ data: BudgetSummary }>('/api/v1/budget/summary')).data,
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
      toast.success('התקציב נשמר');
    },
    onError: (error) => toast.error('שמירת התקציב נכשלה', errorMessage(error)),
  });

  const deleteBudget = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/budget/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success('התקציב נמחק');
    },
    onError: (error) => toast.error('מחיקת התקציב נכשלה', errorMessage(error)),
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
      toast.success('ההוצאה נוספה');
    },
    onError: (error) => toast.error('הוספת ההוצאה נכשלה', errorMessage(error)),
  });

  const deleteExpense = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/budget/expenses/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success('ההוצאה נמחקה');
    },
    onError: (error) => toast.error('מחיקת ההוצאה נכשלה', errorMessage(error)),
  });

  const exportExpenses = useMutation({
    mutationFn: () => api.download('/api/v1/budget/expenses/export'),
    onSuccess: (file) => {
      saveFile(file);
      toast.success('קובץ האקסל הורד');
    },
    onError: (error) => toast.error('הייצוא נכשל', errorMessage(error)),
  });

  const updateCycle = useUpdateBudgetCycle();
  const resetCycle = useResetBudgetCycle();
  const undoReset = useUndoBudgetCycleReset();

  const changeStartDay = (day: number) => {
    if (day === summary?.cycle.startDay) return;

    updateCycle.mutate(day, {
      onSuccess: () => toast.success('יום האיפוס עודכן'),
      onError: (error) => toast.error('עדכון יום האיפוס נכשל', errorMessage(error)),
    });
  };

  const resetCurrentCycle = async () => {
    const ok = await confirm({
      title: 'לאפס את המחזור הנוכחי?',
      description:
        'הסיכום וההוצאות יתחילו להיספר מאפס מעכשיו. ההוצאות עצמן נשמרות בהיסטוריה, ואפשר לבטל את האיפוס.',
      confirmLabel: 'איפוס המחזור',
    });
    if (!ok) return;

    resetCycle.mutate(undefined, {
      onSuccess: () => toast.success('המחזור אופס'),
      onError: (error) => toast.error('איפוס המחזור נכשל', errorMessage(error)),
    });
  };

  const undoCurrentReset = () => {
    undoReset.mutate(undefined, {
      onSuccess: () => toast.success('האיפוס בוטל'),
      onError: (error) => toast.error('ביטול האיפוס נכשל', errorMessage(error)),
    });
  };

  if (budgetsLoading || expensesLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">תקציב משפחתי</h1>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary btn-sm" onClick={() => setBudgetFormOpen(true)}>
            <IconWallet className="h-4 w-4" />
            תקציב חדש
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={() => setExpenseFormOpen(true)}>
            <IconPlus className="h-4 w-4" />
            הוצאה חדשה
          </button>
        </div>
      </div>

      <BudgetSummaryCards
        monthlyExpenses={summary?.monthlyExpenses ?? 0}
        budgetTotal={summary?.budgetTotal ?? 0}
        remaining={summary?.remaining ?? 0}
        personalBudgets={summary?.personalBudgets ?? []}
        currency={defaultCurrency}
      />

      {summary && (
        <BudgetCycleCard
          cycle={summary.cycle}
          canManage={canManageCycle}
          isSaving={updateCycle.isPending}
          isResetting={resetCycle.isPending || undoReset.isPending}
          onChangeStartDay={changeStartDay}
          onReset={() => void resetCurrentCycle()}
          onUndoReset={undoCurrentReset}
        />
      )}

      {(deleteExpense.isError || deleteBudget.isError) && (
        <p className="mb-3 text-sm text-error" role="alert">
          המחיקה נכשלה. נסו שוב.
        </p>
      )}

      <BudgetList
        budgets={budgets ?? []}
        members={members ?? []}
        isDeleting={deleteBudget.isPending}
        onCreate={() => setBudgetFormOpen(true)}
        onDelete={(id) => deleteBudget.mutate(id)}
      />

      <ExpenseList
        expenses={expenses}
        members={members ?? []}
        isDeleting={deleteExpense.isPending}
        isExporting={exportExpenses.isPending}
        onCreate={() => setExpenseFormOpen(true)}
        onDelete={(id) => deleteExpense.mutate(id)}
        onExport={() => exportExpenses.mutate()}
      />

      <LoadMore
        hasMore={Boolean(hasNextPage)}
        isLoading={isFetchingNextPage}
        onClick={() => void fetchNextPage()}
        label="עוד הוצאות"
      />

      <BudgetFormModal
        open={budgetFormOpen}
        defaultCurrency={defaultCurrency}
        members={members ?? []}
        isPending={createBudget.isPending}
        error={createBudget.error}
        onClose={() => setBudgetFormOpen(false)}
        onSubmit={(values) =>
          createBudget.mutate({ ...values, memberUserId: values.memberUserId || undefined })
        }
      />

      <ExpenseFormModal
        open={expenseFormOpen}
        defaultCurrency={defaultCurrency}
        members={members ?? []}
        isPending={createExpense.isPending}
        error={createExpense.error}
        onClose={() => setExpenseFormOpen(false)}
        onSubmit={(values) =>
          createExpense.mutate({ ...values, spentByUserId: values.spentByUserId || undefined })
        }
      />
    </div>
  );
};

export default BudgetPage;
