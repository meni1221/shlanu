import { IconPlus, IconWallet } from '@tabler/icons-react';
import LoadMore from '../../components/ui/LoadMore';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import PageHeader from '../../components/ui/PageHeader';
import QueryError from '../../components/ui/QueryError';
import BudgetSummaryCards from './BudgetSummary';
import BudgetInsights from './BudgetInsights';
import MonthlySummaryCard from './MonthlySummaryCard';
import BudgetCycleCard from './BudgetCycleCard';
import BudgetList from './BudgetList';
import ExpenseList from './ExpenseList';
import BudgetFormModal from './BudgetFormModal';
import ExpenseFormModal from './ExpenseFormModal';
import { useBudgetPage } from './useBudgetPage';
import { t } from '../../lib/i18n';

/**
 * The family budget: what was budgeted, what was spent this cycle, and the two
 * dialogs that add to either list. Data and mutations live in useBudgetPage;
 * the pieces live next to this file.
 */
const BudgetPage = () => {
  const {
    loadError,
    retryLoad,
    retryingLoad,
    members,
    defaultCurrency,
    canManageCycle,
    budgetFormOpen,
    setBudgetFormOpen,
    expenseFormOpen,
    setExpenseFormOpen,
    editingExpense,
    setEditingExpense,
    updateExpense,
    budgets,
    expenses,
    summary,
    isLoading,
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
  } = useBudgetPage();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <PageHeader title={t('תקציב משפחתי')} />
        <div className="card">
          <QueryError
            title={t('שגיאה בטעינת התקציב')}
            onRetry={retryLoad}
            retrying={retryingLoad}
            compact
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t('תקציב משפחתי')}>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setBudgetFormOpen(true)}
          >
            <IconWallet className="h-4 w-4" />
            {t('תקציב חדש')}
          </button>
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => {
              setEditingExpense(null);
              setExpenseFormOpen(true);
            }}
          >
            <IconPlus className="h-4 w-4" />
            {t('הוצאה חדשה')}
          </button>
        </div>
      </PageHeader>

      <BudgetSummaryCards
        monthlyExpenses={summary?.monthlyExpenses ?? 0}
        budgetTotal={summary?.budgetTotal ?? 0}
        remaining={summary?.remaining ?? 0}
        personalBudgets={summary?.personalBudgets ?? []}
        currency={defaultCurrency}
      />

      <BudgetInsights insights={summary?.insights ?? []} />

      {summary?.lastMonth && (
        <MonthlySummaryCard lastMonth={summary.lastMonth} currency={defaultCurrency} />
      )}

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
          {t('המחיקה נכשלה. נסו שוב.')}
        </p>
      )}

      <BudgetList
        budgets={budgets}
        members={members}
        isDeleting={deleteBudget.isPending}
        onDelete={(id) => deleteBudget.mutate(id)}
      />

      <ExpenseList
        expenses={expenses}
        members={members}
        isDeleting={deleteExpense.isPending}
        isExporting={exportExpenses.isPending}
        onEdit={(expense) => {
          setEditingExpense(expense);
          setExpenseFormOpen(true);
        }}
        onDelete={(id) => deleteExpense.mutate(id)}
        onExport={() => exportExpenses.mutate()}
      />

      <LoadMore
        hasMore={Boolean(hasNextPage)}
        isLoading={isFetchingNextPage}
        onClick={() => void fetchNextPage()}
        label={t('עוד הוצאות')}
      />

      <BudgetFormModal
        open={budgetFormOpen}
        defaultCurrency={defaultCurrency}
        members={members}
        isPending={createBudget.isPending}
        error={createBudget.error}
        onClose={() => setBudgetFormOpen(false)}
        onSubmit={(values) =>
          createBudget.mutate({
            ...values,
            memberUserId: values.memberUserId || undefined,
          })
        }
      />

      <ExpenseFormModal
        open={expenseFormOpen}
        expense={editingExpense}
        defaultCurrency={defaultCurrency}
        members={members}
        isPending={createExpense.isPending || updateExpense.isPending}
        error={editingExpense ? updateExpense.error : createExpense.error}
        onClose={() => {
          setExpenseFormOpen(false);
          setEditingExpense(null);
        }}
        onSubmit={(values) => {
          // Empty means explicitly unassigned; the form defaults a new
          // expense to whoever is writing it.
          const payload = { ...values, spentByUserId: values.spentByUserId || null };
          if (editingExpense) {
            updateExpense.mutate({ id: editingExpense.id, values: payload });
          } else {
            createExpense.mutate(payload);
          }
        }}
      />
    </div>
  );
};

export default BudgetPage;
