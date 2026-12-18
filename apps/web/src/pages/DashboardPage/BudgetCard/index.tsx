import DonutChart, { type DonutSlice } from '../../../components/ui/DonutChart';
import { formatCurrency } from '../../../lib/format';
import type { DashboardPayload } from '../../../lib/types';
import DashboardCard from '../DashboardCard';
import { t } from '../../../lib/i18n';

interface BudgetCardProps {
  budget: DashboardPayload['budget'] | undefined;
}

/** Keep the legend short: the six biggest categories, the rest as "אחר". */
const MAX_SLICES = 6;

const categorySlices = (breakdown: Record<string, number>): DonutSlice[] => {
  const sorted = Object.entries(breakdown)
    .map(([label, value]) => ({ label, value }))
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value);
  if (sorted.length <= MAX_SLICES) return sorted;
  const rest = sorted.slice(MAX_SLICES - 1);
  return [
    ...sorted.slice(0, MAX_SLICES - 1),
    {
      label: t('אחר'),
      value: rest.reduce((sum, slice) => sum + slice.value, 0),
    },
  ];
};

/** This cycle's spending against the budget, with a category donut. */
const BudgetCard = ({ budget }: BudgetCardProps) => {
  return (
    <DashboardCard title={t('תקציב המחזור')} to="/app/budget">
      {budget ? (
        <div className="space-y-3">
          <DonutChart
            slices={categorySlices(budget.categoryBreakdown ?? {})}
            ariaLabel={t('התפלגות הוצאות המחזור לפי קטגוריה')}
            formatValue={(value) => formatCurrency(value, 'ILS')}
            centerLabel={t('הוצאות')}
            emptyText={t('עדיין אין הוצאות במחזור הזה')}
          />
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-secondary">{t('תקציב')}</dt>
              <dd className="text-numeric text-ink">
                {formatCurrency(budget.budgetAmount, 'ILS')}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-secondary">{t('נותר')}</dt>
              <dd
                className={`text-numeric ${budget.remaining < 0 ? 'text-error' : 'text-success'}`}
              >
                {formatCurrency(budget.remaining, 'ILS')}
              </dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="text-sm text-ink-secondary">{t('אין נתונים')}</p>
      )}
    </DashboardCard>
  );
};

export default BudgetCard;
