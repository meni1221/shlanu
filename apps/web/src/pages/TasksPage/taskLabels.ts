import { t } from '../../lib/i18n';
export const statusLabels: Record<string, string> = {
  OPEN: t('פתוחה'),
  IN_PROGRESS: t('בתהליך'),
  COMPLETED: t('הושלמה'),
};

export const priorityLabels: Record<string, string> = {
  LOW: t('נמוכה'),
  MEDIUM: t('בינונית'),
  HIGH: t('גבוהה'),
  URGENT: t('דחופה'),
};

export const priorityVariants: Record<string, 'neutral' | 'warning' | 'error'> = {
  LOW: 'neutral',
  MEDIUM: 'neutral',
  HIGH: 'warning',
  URGENT: 'error',
};
