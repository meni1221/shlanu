import type { BabyLog } from '../../lib/types';
import { t } from '../../lib/i18n';

const DIAPER_LABELS: Record<string, string> = {
  WET: t('רטוב'),
  DIRTY: t('מלוכלך'),
  BOTH: t('שניהם'),
};

/** The extras of a log — amount, sleep length, diaper kind — as display parts. */
export const detailSummary = (log: BabyLog): string[] => {
  const parts: string[] = [];
  const details = (log.details ?? {}) as Record<string, unknown>;

  if (typeof details.amountMl === 'number') parts.push(t('{0} מ״ל', [details.amountMl]));
  if (typeof details.durationMinutes === 'number')
    parts.push(t('{0} דקות', [details.durationMinutes]));
  if (typeof details.diaperType === 'string') {
    parts.push(DIAPER_LABELS[details.diaperType] ?? String(details.diaperType));
  }

  return parts;
};
