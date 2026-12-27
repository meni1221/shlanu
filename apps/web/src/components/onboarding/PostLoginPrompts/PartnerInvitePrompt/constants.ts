import { t } from '../../../../lib/i18n';

export const PARTNER_INVITE_QR_SIZE = 176;

export const PARTNER_INVITE_TEXT = {
  title: t('רוצים לנהל את הבית יחד?'),
  body: t('הזמינו את בן או בת הזוג ל־shlanu — היומן, הקניות והמשימות יתעדכנו אצל שניכם.'),
  chips: [t('יומן משותף'), t('קניות בזמן אמת'), t('משימות יחד')],
  scan: t('סרקו עם המצלמה כדי להצטרף'),
  qrAlt: t('קוד QR להצטרפות למשפחה'),
  copy: t('העתקה'),
  copied: t('הקישור הועתק'),
  copyFailed: t('העתקת הקישור נכשלה'),
  whatsapp: t('שליחה ב־WhatsApp'),
  shareText: t('הצטרפו אליי ל־shlanu, ננהל את הבית יחד:'),
  later: t('אולי אחר כך'),
  close: t('סגירה'),
  creating: t('יוצר קוד…'),
  failed: t('יצירת הקוד נכשלה'),
} as const;
