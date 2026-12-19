import { t } from '../../lib/i18n';

/** Every user-facing string on the calendar page, in one place. */
export const CALENDAR_PAGE_TEXT = {
  title: t('יומן משפחתי'),
  newEvent: t('אירוע חדש'),
  loadError: t('שגיאה בטעינת היומן'),
  created: t('האירוע נוצר'),
  createFailed: t('יצירת האירוע נכשלה'),
  updated: t('האירוע עודכן'),
  updateFailed: t('עריכת האירוע נכשלה'),
  deleted: t('האירוע נמחק'),
  deleteFailed: t('מחיקת האירוע נכשלה'),
  googleConnected: t('יומן Google חובר בהצלחה'),
  googleConnectFailed: t('חיבור יומן Google נכשל'),
  googleRetryLater: t('נסו שוב מאוחר יותר'),
} as const;

/** The `?google=` failure reasons the API redirects back with, in plain words. */
export const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  not_configured: t('חיבור ליומן Google אינו מוגדר בשרת'),
  forbidden: t('רק בעל/ת המשפחה יכול/ה לחבר את יומן Google'),
  invalid_state: t('תוקף בקשת החיבור פג. נסו שוב'),
  no_refresh_token: t('Google לא אישר גישה מתמשכת. נסו שוב ואשרו את ההרשאות'),
  exchange_failed: t('ההתחברות ליומן Google נכשלה. נסו שוב'),
  access_denied: t('ההתחברות ליומן Google בוטלה'),
};
