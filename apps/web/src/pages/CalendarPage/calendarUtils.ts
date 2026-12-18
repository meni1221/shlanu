import { t } from '../../lib/i18n';
/** Sunday-first, matching the Israeli week. */
export const WEEKDAYS = [t('א׳'), t('ב׳'), t('ג׳'), t('ד׳'), t('ה׳'), t('ו׳'), t('ש׳')];

/** First and last instant of the month the given date falls in. */
export const monthRange = (date: Date): { start: string; end: string } => {
  const start = new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
  return { start: start.toISOString(), end: end.toISOString() };
};

/** `YYYY-MM-DD` in local time, used to bucket events into calendar days. */
export const dayKey = (value: string | Date): string => {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
};
