import type { CurrentFamily } from '../../../../lib/types';
import { t } from '../../../../lib/i18n';

interface FamilySummaryProps {
  family: CurrentFamily | undefined;
  isLoading: boolean;
}

/** The family name, its size and its default currency. */
const FamilySummary = ({ family, isLoading }: FamilySummaryProps) => {
  return (
    <div className="rounded-4 bg-cream px-3 py-2">
      <p className="text-sm font-medium text-ink">
        {isLoading ? t('טוען…') : (family?.name ?? '—')}
      </p>
      <p className="text-xs text-ink-secondary">
        {t('{0} חברים · מטבע ברירת מחדל: {1}', [
          family?.memberCount ?? 0,
          family?.defaultCurrency ?? 'ILS',
        ])}
      </p>
    </div>
  );
};

export default FamilySummary;
