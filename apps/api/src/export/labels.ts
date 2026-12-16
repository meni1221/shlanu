/**
 * The Hebrew words for the enums the database stores in English.
 *
 * Exports are read by people, not by the app, so they should not be handed
 * `IN_PROGRESS` and left to guess.
 */

const TASK_STATUS: Record<string, string> = {
  OPEN: 'פתוחה',
  IN_PROGRESS: 'בטיפול',
  COMPLETED: 'הושלמה',
};

const TASK_PRIORITY: Record<string, string> = {
  LOW: 'נמוכה',
  MEDIUM: 'בינונית',
  HIGH: 'גבוהה',
  URGENT: 'דחופה',
};

const BUDGET_PERIOD: Record<string, string> = {
  MONTHLY: 'חודשי',
  YEARLY: 'שנתי',
};

const BABY_LOG_TYPE: Record<string, string> = {
  FEEDING: 'האכלה',
  SLEEP: 'שינה',
  DIAPER: 'חיתול',
  NOTE: 'הערה',
};

const NOTIFICATION_TYPE: Record<string, string> = {
  TASK_ASSIGNED: 'משימה שהוקצתה',
  TASK_DUE_SOON: 'משימה מתקרבת',
  EVENT_REMINDER: 'תזכורת לאירוע',
  DAILY_DIGEST: 'סיכום יומי',
  EXPENSE_ADDED: 'הוצאה חדשה',
  WEEKLY_SUMMARY: 'סיכום שבועי',
  INVITATION: 'הזמנה',
  SYSTEM: 'מערכת',
};

const MEMBER_ROLE: Record<string, string> = {
  OWNER: 'בעל/ת המשפחה',
  MEMBER: 'חבר/ה',
};

const looksUp = (table: Record<string, string>) => (value: string | undefined): string =>
  value ? (table[value] ?? value) : '';

export const taskStatusLabel = looksUp(TASK_STATUS);
export const taskPriorityLabel = looksUp(TASK_PRIORITY);
export const budgetPeriodLabel = looksUp(BUDGET_PERIOD);
export const babyLogTypeLabel = looksUp(BABY_LOG_TYPE);
export const notificationTypeLabel = looksUp(NOTIFICATION_TYPE);
export const memberRoleLabel = looksUp(MEMBER_ROLE);

/** An empty cell rather than the string "Invalid Date". */
export const dateCell = (value: Date | string | null | undefined): Date | null =>
  value ? new Date(value) : null;

export const textCell = (value: string | null | undefined): string => value ?? '';
