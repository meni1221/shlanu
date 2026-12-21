import { t } from '../../../lib/i18n';

/** Public articles index, linked from Settings beside the help card. */
export const ARTICLES_HREF = '/articles';

/** The section's own strings. */
export const HELP_FEEDBACK_TEXT = {
  title: t('עזרה ופידבק'),
  description: t('משהו לא עובד, חסר לכם משהו, או סתם יש רעיון? כתבו לנו — אנחנו קוראים הכול.'),
  emailSubject: t('עזרה ופידבק — שלנו'),
  emailAriaLabel: (email: string): string => t('שליחת דוא״ל אלינו: {0}', [email]),
  emailButton: t('שליחת מייל לתמיכה'),
  articlesButton: t('מאמרים וטיפים'),
} as const;
