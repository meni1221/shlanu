import { t } from '../../../../lib/i18n';

export const NOTIFICATIONS_PROMPT_TEXT = {
  title: t('להפעיל התראות?'),
  body: t(
    'כך תקבלו עדכון כשמישהו במשפחה מדווח על התינוק, כשמשימה משויכת אליכם וכשנוספת הוצאה — גם כשהאפליקציה סגורה.',
  ),
  enable: t('הפעלת התראות'),
  notNow: t('לא עכשיו'),
} as const;
