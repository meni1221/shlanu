import { t } from '../../../lib/i18n';

export const CONNECTED_SECTION_TEXT = {
  connected: t('מחובר'),
  toAccount: t(' לחשבון '),
  syncingNow: t('מסנכרן עכשיו מול Google…'),
  neverSynced: t('עדיין לא בוצע סנכרון'),
  autoSyncNote: t(
    'הסנכרון אוטומטי כל רבע שעה, ואפשר גם לסנכרן מיד. אירועים מהיומן הראשי של החשבון נראים לכל בני המשפחה.',
  ),
  syncNow: t('סנכרן עכשיו'),
  syncing: t('מסנכרן…'),
  disconnect: t('ניתוק'),
  disconnecting: t('מנתק…'),
  ownerOnly: t('רק בעל/ת המשפחה יכול/ה לסנכרן או לנתק את יומן Google.'),
  lastSync: (when: string): string => t('סנכרון אחרון: {0}', [when]),
} as const;
