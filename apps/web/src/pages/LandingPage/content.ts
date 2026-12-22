import type { ComponentType } from 'react';
import {
  IconAccessible,
  IconApps,
  IconBrandGithub,
  IconGift,
  IconLanguage,
  IconQrcode,
  IconRobot,
  IconBabyBottle,
  IconBell,
  IconCalendar,
  IconCheck,
  IconHeart,
  IconShield,
  IconSparkles,
  IconUsers,
  IconWallet,
} from '@tabler/icons-react';
import { t } from '../../lib/i18n';

export interface LandingItem {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
}

/** The product pillars shown in the features grid. */
export const FEATURES: LandingItem[] = [
  {
    icon: IconCheck,
    title: t('משימות משפחתיות'),
    description: t('ניהול משימות משותף עם הקצאת אחריות, עדיפויות ותאריכי יעד'),
  },
  {
    icon: IconCalendar,
    title: t('יומן משפחתי'),
    description: t('סינכרון אירועים, פגישות ומסגרות זמן לכל בני המשפחה'),
  },
  {
    icon: IconBabyBottle,
    title: t('שגרת התינוק'),
    description: t('מעקב הזנה, שינה וחיתולים — גם לתאומים, עם סיכומים יומיים'),
  },
  {
    icon: IconWallet,
    title: t('תקציב משפחתי'),
    description: t('ניהול הוצאות והכנסות עם סיכומים לפי קטגוריות'),
  },
  {
    icon: IconAccessible,
    title: t('עברית ונגישות'),
    description: t('ממשק עברי מלא, קיצורי מקלדת ותפריט נגישות צף'),
  },
  {
    icon: IconBell,
    title: t('התראות חכמות'),
    description: t('תזכורות בזמן על משימות ואירועים'),
  },
];


/** Why Shlanu over juggling separate apps, shown in the advantage section. */
export const ADVANTAGES: LandingItem[] = [
  {
    icon: IconLanguage,
    title: t('עברית מהיסוד'),
    description: t('לא תרגום של אפליקציה זרה: ממשק עברי מלא מימין לשמאל, עם חגים וצומות בלוח השנה'),
  },
  {
    icon: IconApps,
    title: t('הכול במקום אחד'),
    description: t('משימות, יומן, תינוק, תקציב וקניות באפליקציה אחת — בלי לקפוץ בין חמש אפליקציות וצ׳אטים'),
  },
  {
    icon: IconQrcode,
    title: t('חיבור בן הזוג בסריקה'),
    description: t('סריקת QR אחת ובן או בת הזוג בפנים, בלי להזין כתובת מייל ובלי לחכות להזמנה'),
  },
  {
    icon: IconGift,
    title: t('חינם, בלי כרטיס אשראי'),
    description: t('מתחילים בחינם מהטלפון, בלי התקנה מחנות ובלי מנוי שמתחדש בשקט'),
  },
  {
    icon: IconRobot,
    title: t('מוכן לעידן ה-AI'),
    description: t('חיבור MCP אישי מאפשר לעוזר ה-AI שלכם לקרוא משימות ואירועים ולעזור לנהל את הבית'),
  },
  {
    icon: IconBrandGithub,
    title: t('קוד גלוי לעיון ושקוף'),
    description: t('הקוד גלוי לעיון ב-GitHub לכל מי שרוצה לבדוק איך אנחנו שומרים על הנתונים שלכם'),
  },
];

/** The value promises shown in the security section. */
export const BENEFITS: LandingItem[] = [
  {
    icon: IconHeart,
    title: t('פחות עומס מנטלי'),
    description: t('כל המידע במקום אחד — לא צריך לזכור כלום'),
  },
  {
    icon: IconUsers,
    title: t('שיתוף פעולה אמיתי'),
    description: t('כל בני המשפחה רואים את אותה תמונה'),
  },
  {
    icon: IconShield,
    title: t('פרטיות מלאה'),
    description: t('הנתונים שלכם שייכים לכם — ואינם משמשים לפרסום'),
  },
  {
    icon: IconSparkles,
    title: t('פשוט ונעים לשימוש'),
    description: t('ממשק נקי וברור שקל להבין מהרגע הראשון, גם מהטלפון'),
  },
];

export const NAV_LINKS = [
  { href: '#features', label: t('תכונות') },
  { href: '#how-it-works', label: t('איך זה עובד') },
  { href: '#security', label: t('אבטחה') },
  { href: '#faq', label: t('שאלות') },
];

/** The three onboarding steps. */
export const STEPS = [
  {
    step: '1',
    title: t('צרו משפחה'),
    description: t('הרשמו וצרו סביבת עבודה משפחתית'),
  },
  {
    step: '2',
    title: t('זמנו בני משפחה'),
    description: t('שלחו הזמנות לבני משפחה אחרים'),
  },
  {
    step: '3',
    title: t('התחילו לתאם'),
    description: t('צרו משימות, אירועים ותקציב משותף'),
  },
];
