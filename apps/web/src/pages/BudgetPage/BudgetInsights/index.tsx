import { IconBulb, IconCircleCheck, IconAlertTriangle, IconInfoCircle } from '@tabler/icons-react';
import { translateServerMessage } from '../../../lib/i18n';
import type { BudgetInsight } from '../../../lib/types';
import { t } from '../../../lib/i18n';

const TONE_ICON = {
  positive: IconCircleCheck,
  warning: IconAlertTriangle,
  neutral: IconInfoCircle,
} as const;

const TONE_CLASS = {
  positive: 'text-success',
  warning: 'text-error',
  neutral: 'text-ink-secondary',
} as const;

/**
 * Descriptive, rule-based insights about the running cycle, computed on the
 * server from the family's own expenses. No external AI is involved.
 */
const BudgetInsights = ({ insights }: { insights: BudgetInsight[] }) => (
  <section className="card mb-6" aria-label={t('תובנות תקציב')}>
    <h2 className="section-title mb-3 flex items-center gap-2">
      <IconBulb className="h-5 w-5 text-forest-text" />
      {t('תובנות התקציב')}
    </h2>
    {insights.length === 0 ? (
      <p className="text-sm text-ink-secondary">
        {t('עדיין אין מספיק הוצאות במחזור כדי להציג תובנות. ככל שתירשמו יותר, התמונה תתבהר.')}
      </p>
    ) : (
      <ul className="space-y-2">
        {insights.map((insight) => {
          const Icon = TONE_ICON[insight.tone];
          return (
            <li key={insight.kind} className="flex items-start gap-2 text-sm text-ink">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${TONE_CLASS[insight.tone]}`} />
              <span>{translateServerMessage(insight.text)}</span>
            </li>
          );
        })}
      </ul>
    )}
  </section>
);

export default BudgetInsights;
