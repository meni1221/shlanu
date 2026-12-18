import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

interface QueryErrorProps {
  /** What failed to load, e.g. "שגיאה בטעינת משימות". */
  title: string;
  /** Runs the failed request again. */
  onRetry: () => void;
  /** The retry is in flight, so the button waits and says so. */
  retrying?: boolean;
  /** Inside a card rather than owning the whole screen: tighter spacing. */
  compact?: boolean;
}

/**
 * The load-failure state every screen shows instead of an empty list or
 * misleading zeros when the server does not answer. It says plainly that
 * nothing was lost and offers the one useful action: try again.
 */
const QueryError = ({ title, onRetry, retrying = false, compact = false }: QueryErrorProps) => (
  <div
    className={`flex flex-col items-center justify-center text-center ${
      compact ? 'py-6' : 'py-16'
    }`}
    role="alert"
  >
    <div className="mb-4 rounded-full bg-error-light p-4">
      <IconAlertTriangle className="h-6 w-6 text-error" aria-hidden="true" />
    </div>
    <h3 className="mb-1 text-base font-semibold text-ink">{title}</h3>
    <p className="mb-4 max-w-sm text-sm text-ink-secondary">
      {t('השרת לא ענה כרגע. הנתונים שלכם לא נמחקו — נסו שוב בעוד רגע.')}
    </p>
    <button
      type="button"
      className="btn-primary btn-sm"
      disabled={retrying}
      onClick={onRetry}
    >
      <IconRefresh className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
      {retrying ? t('טוען…') : t('נסו שוב')}
    </button>
  </div>
);

export default QueryError;
