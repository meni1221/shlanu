import { t } from '../../lib/i18n';

/** Query key for the connection status, shared by the card's mutations. */
export const GOOGLE_CALENDAR_STATUS_KEY = ['calendar', 'google', 'status'];

/** The card's own strings; each section keeps its strings in its folder. */
export const GOOGLE_CALENDAR_CARD_TEXT = {
  ariaLabel: t('חיבור יומן Google'),
  updatesCaption: t('יומן Google מתעדכן כל רבע שעה'),
  notConfigured: t('חיבור ליומן Google אינו מוגדר בשרת כרגע. נסו שוב מאוחר יותר.'),
  connectFailed: t('התחברות ליומן Google נכשלה'),
  synced: t('היומן סונכרן'),
  syncFailed: t('סנכרון יומן Google נכשל'),
  disconnected: t('יומן Google נותק'),
  disconnectFailed: t('ניתוק יומן Google נכשל'),
  disconnectTitle: t('לנתק את יומן Google?'),
  disconnectDescription: t(
    'אירועים שכבר נמשכו נשארים ביומן שלנו ולא ימשיכו להתעדכן מול Google. אפשר לחבר מחדש בכל עת.',
  ),
  disconnectLabel: t('ניתוק'),
  syncSummary: (pushed: number, pulled: number, updated: number, deleted: number): string =>
    t('נשלחו {0} · נמשכו {1} · עודכנו {2} · נמחקו {3}', [pushed, pulled, updated, deleted]),
} as const;
