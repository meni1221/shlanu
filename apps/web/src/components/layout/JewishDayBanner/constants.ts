/**
 * Texts and settings for the Jewish-day banner.
 *
 * The Hebrew strings are the source text: the component passes them through
 * `t()`, so English comes from the shared dictionary in `lib/i18n` and a
 * missing entry degrades to Hebrew instead of breaking the banner. `{0}` is
 * the day name or the time, filled in by the caller.
 */
export const JEWISH_DAY_TEXTS = {
  fast: 'צום קל — {0}',
  fastBegins: 'הצום מתחיל ב־{0}',
  beginsAt: 'מתחיל ב־{0}',
  endsAt: 'מסתיים ב־{0}',
  holiday: 'חג שמח — {0}',
  chanukah: 'חנוכה שמח — {0}',
  purim: 'פורים שמח — {0}',
  roshHashana: 'שנה טובה — {0}',
  erevYomKippur: 'חתימה טובה — {0}',
  yomKippur: 'גמר חתימה טובה — {0}',
  cholHaMoed: 'מועדים לשמחה — {0}',
  shabbat: 'שבת שלום',
  roshChodesh: 'ראש חודש טוב',
  festiveDay: '{0} שמח',
  specialDay: 'היום {0}',
  plainDay: '{0}',
  candleLighting: 'הדלקת נרות {0}',
  havdalah: 'הבדלה {0}',
  jerusalemTime: 'לפי שעון ירושלים',
  dismissForToday: 'סגירת ההודעה להיום',
} as const;

/**
 * Hebcal's free JSON API (no key). Jerusalem is the reference location for
 * candle-lighting, havdalah and fast times, and `i=on` selects the Israeli
 * calendar (one day of Yom Tov). `lg=he` still returns the English
 * `title_orig` next to the Hebrew name, so one response serves both UI
 * languages and one cache entry is enough.
 */
export const HEBCAL_API_URL = 'https://www.hebcal.com/hebcal';
export const HEBCAL_JERUSALEM_GEONAME_ID = '281184';
export const HEBCAL_TIME_ZONE = 'Asia/Jerusalem';

/** A slow or unreachable Hebcal must never hold the app up. */
export const HEBCAL_FETCH_TIMEOUT_MS = 5_000;

/** One cache entry per Jerusalem date; dismissal lasts for that date only. */
export const JEWISH_DAY_CACHE_KEY_PREFIX = 'shlanu:jewish-day:v1:';
export const JEWISH_DAY_DISMISSED_KEY = 'shlanu:jewish-day-dismissed';

/**
 * Minor and modern days that get a "שמח" greeting. Anything else minor or
 * modern is announced plainly ("היום …"), and the somber days below are
 * named without a greeting at all.
 */
export const FESTIVE_SPECIAL_DAYS = new Set([
  'Lag BaOmer',
  "Tu B'Av",
  "Tu BiShvat",
  'Purim Katan',
  'Shushan Purim',
  'Chag HaBanot',
  "Yom HaAtzma'ut",
  'Yom Yerushalayim',
  'Sigd',
]);

export const SOMBER_SPECIAL_DAYS = new Set(['Yom HaShoah', 'Yom HaZikaron']);
