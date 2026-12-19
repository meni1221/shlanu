import { useState } from 'react';
import { IconChevronDown } from '@tabler/icons-react';
import { formatCurrency, formatDate } from '../../../lib/format';
import type { PersonalBudgetSummary } from '../../../lib/types';
import { t } from '../../../lib/i18n';

interface BudgetSummaryProps {
  /** Expenses recorded in the current budget cycle. */
  monthlyExpenses: number;
  /** Sum of the shared monthly budgets. */
  budgetTotal: number;
  /** What is left of the shared monthly budget. */
  remaining: number;
  /** Per-member totals for personal budgets and attributed expenses. */
  personalBudgets: PersonalBudgetSummary[];
  currency: string;
}

/** The three numbers people open the budget screen for, plus per-person totals. */
const BudgetSummary = ({
  monthlyExpenses,
  budgetTotal,
  remaining,
  personalBudgets,
  currency,
}: BudgetSummaryProps) => {
  const hasPersonalActivity = personalBudgets.some(
    (entry) => entry.budgetTotal > 0 || entry.spent > 0,
  );

  return (
    <div className="mb-6 space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card">
          <p className="text-label mb-1">{t('הוצאות המחזור')}</p>
          <p className="text-2xl font-bold text-error text-numeric">
            {formatCurrency(monthlyExpenses, currency)}
          </p>
        </div>
        <div className="card">
          <p className="text-label mb-1">{t('תקציב חודשי משותף')}</p>
          <p className="text-2xl font-bold text-ink text-numeric">
            {formatCurrency(budgetTotal, currency)}
          </p>
        </div>
        <div className="card">
          <p className="text-label mb-1">{t('נותר')}</p>
          <p
            className={`text-2xl font-bold text-numeric ${
              remaining < 0 ? 'text-error' : 'text-success'
            }`}
          >
            {formatCurrency(remaining, currency)}
          </p>
        </div>
      </div>

      {hasPersonalActivity && (
        <div>
          <h2 className="section-title mb-3">{t('תקציב לפי בן/בת משפחה')}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {personalBudgets.map((entry) => (
              <PersonCard key={entry.userId} entry={entry} currency={currency} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default BudgetSummary;

/** One member's totals. Clicking the person opens their expense breakdown. */
const PersonCard = ({
  entry,
  currency,
}: {
  entry: PersonalBudgetSummary;
  currency: string;
}) => {
  const [open, setOpen] = useState(false);
  const expenses = entry.expenses ?? [];
  const hasExpenses = expenses.length > 0;

  const totals = (
    <>
      <span className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{entry.displayName}</span>
        {hasExpenses && (
          <span className="flex items-center gap-1 text-xs text-ink-secondary">
            {open ? t('סגירת הפירוט') : t('על מה הוציא/ה?')}
            <IconChevronDown
              className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>
        )}
      </span>
      <span className="block space-y-1 text-xs text-ink-secondary">
        <span className="flex items-center justify-between gap-2">
          <span>{t('תקציב')}</span>
          <span className="text-numeric text-ink">{formatCurrency(entry.budgetTotal, currency)}</span>
        </span>
        <span className="flex items-center justify-between gap-2">
          <span>{t('הוציא/ה')}</span>
          <span className="text-numeric text-ink">{formatCurrency(entry.spent, currency)}</span>
        </span>
        <span className="flex items-center justify-between gap-2">
          <span>{t('נותר')}</span>
          <span
            className={`text-numeric font-semibold ${
              entry.remaining < 0 ? 'text-error' : 'text-success'
            }`}
          >
            {formatCurrency(entry.remaining, currency)}
          </span>
        </span>
      </span>
    </>
  );

  return (
    <div className="card">
      {hasExpenses ? (
        <button
          type="button"
          className="block w-full text-start"
          aria-expanded={open}
          aria-label={t('פירוט ההוצאות של {0}', [entry.displayName])}
          onClick={() => setOpen((value) => !value)}
        >
          {totals}
        </button>
      ) : (
        totals
      )}

      {open && hasExpenses && (
        <ul className="mt-3 space-y-2 border-t border-border pt-3">
          {expenses.map((expense) => (
            <li key={expense.id} className="flex items-start justify-between gap-2 text-xs">
              <span className="min-w-0">
                <span className="block font-medium text-ink">{expense.category}</span>
                <span className="block break-words text-ink-secondary">
                  {formatDate(expense.occurredAt)}
                  {expense.description && <> · {expense.description}</>}
                </span>
              </span>
              <span className="text-numeric shrink-0 font-medium text-ink">
                {formatCurrency(expense.amount, expense.currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
