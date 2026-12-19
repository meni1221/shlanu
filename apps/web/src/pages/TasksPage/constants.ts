import { t } from '../../lib/i18n';

/** Every user-facing string on the tasks page, in one place. */
export const TASKS_PAGE_TEXT = {
  title: t('משימות'),
  select: t('בחירה'),
  newTask: t('משימה חדשה'),
  loadError: t('שגיאה בטעינת משימות'),
  loadMore: t('עוד משימות'),
  created: t('המשימה נוצרה'),
  createFailed: t('המשימה לא נוצרה'),
  updateFailed: t('עדכון המשימה נכשל'),
  deleted: t('המשימה נמחקה'),
  deleteFailed: t('מחיקת המשימה נכשלה'),
  updated: t('המשימה עודכנה'),
  bulkDeleteFailed: t('מחיקת המשימות נכשלה'),
  bulkDeleteDescription: t('המשימות שנבחרו יימחקו לצמיתות.'),
  deleteLabel: t('מחיקה'),
  bulkDeleted: (count: number): string =>
    count === 1 ? t('משימה אחת נמחקה') : t('{0} משימות נמחקו', [count]),
  bulkDeleteTitle: (count: number): string =>
    count === 1 ? t('למחוק משימה אחת?') : t('למחוק {0} משימות?', [count]),
} as const;

/** Tasks fetched per page of the infinite list. */
export const TASKS_PAGE_SIZE = 50;
