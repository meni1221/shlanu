import { formatCurrency } from '../../../lib/format';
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
              <div key={entry.userId} className="card">
                <p className="mb-2 text-sm font-semibold text-ink">{entry.displayName}</p>
                <dl className="space-y-1 text-xs text-ink-secondary">
                  <div className="flex items-center justify-between gap-2">
                    <dt>{t('תקציב')}</dt>
                    <dd className="text-numeric text-ink">
                      {formatCurrency(entry.budgetTotal, currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt>{t('הוציא/ה')}</dt>
                    <dd className="text-numeric text-ink">
                      {formatCurrency(entry.spent, currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt>{t('נותר')}</dt>
                    <dd
                      className={`text-numeric font-semibold ${
                        entry.remaining < 0 ? 'text-error' : 'text-success'
                      }`}
                    >
                      {formatCurrency(entry.remaining, currency)}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default BudgetSummary;
