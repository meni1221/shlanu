/** Defaults, limits and user-facing texts for budgets and expenses. */

export const CURRENCY_SYMBOLS: Record<string, string> = {
  ILS: '₪',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export const BUDGET_DEFAULT_CURRENCY = 'ILS';
export const BUDGET_DEFAULT_PERIOD = 'MONTHLY';
export const BUDGET_DEFAULT_TIME_ZONE = 'Asia/Jerusalem';
export const BUDGET_LIST_LIMIT = 200;
export const PERSONAL_BUDGET_EXPENSE_LIMIT = 50;
export const EXPENSE_ADDED_NOTIFICATION_TYPE = 'EXPENSE_ADDED';

export const BUDGET_MESSAGES = {
  budgetNotFound: 'תקציב לא נמצא',
  expenseNotFound: 'הוצאה לא נמצאה',
  familyNotFound: 'משפחה לא נמצאה',
  memberNotInFamily: 'בן/בת המשפחה שנבחרו אינם חברים במשפחה',
  ownerOnlyCycle: 'רק בעל/ת המשפחה יכולים לשנות את מחזור התקציב',
  defaultFamilyName: 'המשפחה',
  expenseAddedTitle: 'הוצאה חדשה',
  unknownReporter: 'בן/בת משפחה',
} as const;
