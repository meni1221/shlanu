import { t } from '../../../lib/i18n';

/** Every user-facing string in the event details popup, in one place. */
export const EVENT_DETAILS_TEXT = {
  title: t('פרטי אירוע'),
  edit: t('עריכה'),
  close: t('סגירה'),
  location: t('מקום'),
  category: t('קטגוריה'),
  description: t('תיאור'),
  reminder: t('תזכורת'),
  allDay: t('כל היום'),
  googleSource: t('מסונכרן עם Google'),
} as const;

/** Reminder choices, worded the same as in the event form. */
export const REMINDER_LABELS: Record<number, string> = {
  15: t('15 דקות לפני'),
  60: t('שעה לפני'),
  1440: t('יום לפני'),
};

export const NO_REMINDER_LABEL = t('בלי תזכורת');
