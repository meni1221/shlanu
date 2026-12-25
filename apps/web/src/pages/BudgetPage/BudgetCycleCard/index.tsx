import { IconArrowBackUp, IconCalendarRepeat, IconRefresh } from '@tabler/icons-react';
import Badge from '../../../components/ui/Badge';
import { formatDate } from '../../../lib/format';
import type { BudgetCycle } from '../../../lib/types';
import { t } from '../../../lib/i18n';

interface BudgetCycleCardProps {
  cycle: BudgetCycle;
  /** Only the family owner may move or reset the cycle. */
  canManage: boolean;
  isSaving: boolean;
  isResetting: boolean;
  onChangeStartDay: (day: number) => void;
  onReset: () => void;
  onUndoReset: () => void;
}

const DAYS = Array.from({ length: 28 }, (_, index) => index + 1);

/**
 * The last day of the cycle: one millisecond before the next one starts, so
 * the date is right even on the night the clocks move.
 */
const lastDay = (end: string): Date => new Date(new Date(end).getTime() - 1);

/**
 * The family's budget month: when it started, when the next one starts, and the
 * two controls that let the owner shape it.
 *
 * A reset does not delete a single expense — it moves the point the running
 * cycle counts from, which is why it can be undone.
 */
const BudgetCycleCard = ({
  cycle,
  canManage,
  isSaving,
  isResetting,
  onChangeStartDay,
  onReset,
  onUndoReset,
}: BudgetCycleCardProps) => {
  return (
    <div className="card mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-4 bg-sage-light text-forest-text"
          aria-hidden="true"
        >
          <IconCalendarRepeat className="h-5 w-5" />
        </span>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-ink">{t('מחזור התקציב')}</p>
            {cycle.isManuallyReset && <Badge variant="warning">{t('אופס ידנית')}</Badge>}
          </div>
          <p className="text-xs text-ink-secondary">
            {formatDate(cycle.start)} – {formatDate(lastDay(cycle.end))}
          </p>
          <p className="text-xs text-ink-secondary">
            {t('הסיכום סופר הוצאות מתחילת המחזור ועד סופו.')}
          </p>
        </div>
      </div>

      {canManage ? (
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="budget-start-day" className="label mb-1">
              {t('יום איפוס בחודש')}
            </label>
            <select
              id="budget-start-day"
              className="input w-28"
              value={cycle.startDay}
              disabled={isSaving}
              onChange={(event) => onChangeStartDay(Number(event.target.value))}
            >
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          </div>

          {cycle.isManuallyReset ? (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={onUndoReset}
              disabled={isResetting}
            >
              <IconArrowBackUp className="h-4 w-4" />
              {t('ביטול האיפוס')}
            </button>
          ) : (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={onReset}
              disabled={isResetting}
            >
              <IconRefresh className="h-4 w-4" />
              {isResetting ? t('מאפס…') : t('איפוס המחזור')}
            </button>
          )}
        </div>
      ) : (
        <p className="max-w-xs text-xs text-ink-secondary">
          {t('רק בעל/ת המשפחה יכולים לשנות את יום האיפוס או לאפס את המחזור.')}
        </p>
      )}
    </div>
  );
};

export default BudgetCycleCard;
