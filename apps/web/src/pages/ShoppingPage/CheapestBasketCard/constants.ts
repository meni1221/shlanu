export const TEXT = {
  title: 'הסל הכי זול בסביבה שלך',
  prompt: 'אשרו מיקום כדי שנמצא איפה הרשימה שלכם הכי זולה בישראל. המיקום מעוגל ולא נשמר.',
  button: 'מצאו את הסל הזול',
  loading: 'בודקים מחירים בסביבה…',
  denied: 'לא אישרתם מיקום, אז אי אפשר להשוות סניפים בסביבה.',
  unavailable: 'השוואת המחירים עדיין לא זמינה באזור שלכם.',
  total: 'לכל הרשימה',
  partialTotal: 'לפריטים שנמצאו',
  matched: 'נמצאו {0} מתוך {1} פריטים',
  updated: 'עודכן היום · מחירי הרשתות הרשמיים',
  navigate: 'ניווט',
  navigateWith: 'נווט באמצעות',
  details: 'פירוט מחירים בכל הרשתות',
  notFound: 'לא נמצא',
  removeStore: 'הסר חנות',
  restoreStores: 'הצג חנויות שהוסרו',
  allRemoved: 'כל החנויות הוסרו מהרשימה',
} as const;

export const NAV_APPS = [
  { name: 'Waze', url: (query: string) => `https://waze.com/ul?q=${encodeURIComponent(query)}&navigate=yes` },
  { name: 'Google Maps', url: (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` },
  { name: 'Apple Maps', url: (query: string) => `https://maps.apple.com/?q=${encodeURIComponent(query)}` },
] as const;
