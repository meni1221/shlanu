import { IconArrowsExchange, IconCalendarCheck, IconShieldCheck } from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

export const DISCONNECTED_SECTION_TEXT = {
  connect: t('חיבור ליומן Google'),
  connecting: t('מעביר ל-Google…'),
  ownerOnly: t('רק בעל/ת המשפחה יכול/ה לחבר את יומן Google.'),
} as const;

/** What the two-way sync actually does, shown before connecting. */
export const SYNC_BENEFITS = [
  {
    icon: IconArrowsExchange,
    text: t('אירועים עוברים בשני הכיוונים — מ-Google לכאן ומכאן ל-Google'),
  },
  {
    icon: IconCalendarCheck,
    text: t('הסנכרון אוטומטי כל רבע שעה, ואפשר גם לסנכרן מיד בלחיצה על "סנכרן עכשיו"'),
  },
  {
    icon: IconShieldCheck,
    text: t('אפשר לנתק בכל עת, והאירועים שכבר נמשכו נשארים כאן'),
  },
];
