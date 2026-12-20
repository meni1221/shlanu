import { t } from '../../lib/i18n';

/** Every user-facing string on the budget page, in one place. */
export const BUDGET_PAGE_TEXT = {
  title: t('תקציב משפחתי'),
  loadError: t('שגיאה בטעינת התקציב'),
  newBudget: t('תקציב חדש'),
  newExpense: t('הוצאה חדשה'),
  deleteFailed: t('המחיקה נכשלה. נסו שוב.'),
  loadMore: t('עוד הוצאות'),
  budgetSaved: t('התקציב נשמר'),
  budgetSaveFailed: t('שמירת התקציב נכשלה'),
  budgetDeleted: t('התקציב נמחק'),
  budgetDeleteFailed: t('מחיקת התקציב נכשלה'),
  expenseAdded: t('ההוצאה נוספה'),
  expenseAddFailed: t('הוספת ההוצאה נכשלה'),
  expenseUpdated: t('ההוצאה עודכנה'),
  expenseUpdateFailed: t('עריכת ההוצאה נכשלה'),
  expenseDeleted: t('ההוצאה נמחקה'),
  expenseDeleteFailed: t('מחיקת ההוצאה נכשלה'),
  exportDone: t('קובץ האקסל הורד'),
  exportFailed: t('הייצוא נכשל'),
  startDayUpdated: t('יום האיפוס עודכן'),
  startDayUpdateFailed: t('עדכון יום האיפוס נכשל'),
  resetTitle: t('לאפס את המחזור הנוכחי?'),
  resetDescription: t(
    'הסיכום וההוצאות יתחילו להיספר מאפס מעכשיו. ההוצאות עצמן נשמרות בהיסטוריה, ואפשר לבטל את האיפוס.',
  ),
  resetLabel: t('איפוס המחזור'),
  resetDone: t('המחזור אופס'),
  resetFailed: t('איפוס המחזור נכשל'),
  undoResetDone: t('האיפוס בוטל'),
  undoResetFailed: t('ביטול האיפוס נכשל'),
} as const;

/** Expenses fetched per page of the infinite list. */
export const EXPENSES_PAGE_SIZE = 30;
