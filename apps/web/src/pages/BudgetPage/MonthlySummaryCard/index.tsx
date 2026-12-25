import { IconChartPie } from '@tabler/icons-react';
import DonutChart from '../../../components/ui/DonutChart';
import { formatCurrency } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import type { Currency, LastMonthSummary } from '../../../lib/types';

interface MonthlySummaryCardProps {
  lastMonth: LastMonthSummary;
  currency: Currency;
}

/**
 * Last month's spending as a donut, with each category's share in percent —
 * the same numbers the monthly summary notification sends on the 1st.
 */
const MonthlySummaryCard = ({ lastMonth, currency }: MonthlySummaryCardProps) => (
  <section className="card mb-6" aria-label={t('סיכום החודש שעבר')}>
    <h2 className="section-title mb-3 flex items-center gap-2">
      <IconChartPie className="h-5 w-5 text-forest-text" />
      {t('סיכום החודש שעבר')}
    </h2>
    <DonutChart
      slices={lastMonth.categories.map((entry) => ({
        label: entry.category,
        value: entry.amount,
      }))}
      ariaLabel={t('התפלגות הוצאות החודש שעבר לפי קטגוריה')}
      formatValue={(value) => formatCurrency(value, currency)}
      centerLabel={t('הוצאות')}
      emptyText={t('לא היו הוצאות בחודש שעבר')}
    />
  </section>
);

export default MonthlySummaryCard;
