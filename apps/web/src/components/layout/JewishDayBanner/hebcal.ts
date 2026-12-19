import {
  FESTIVE_SPECIAL_DAYS,
  HEBCAL_API_URL,
  HEBCAL_FETCH_TIMEOUT_MS,
  HEBCAL_JERUSALEM_GEONAME_ID,
  HEBCAL_TIME_ZONE,
  JEWISH_DAY_CACHE_KEY_PREFIX,
  JEWISH_DAY_DISMISSED_KEY,
  JEWISH_DAY_TEXTS,
  SOMBER_SPECIAL_DAYS,
} from './constants';

/**
 * The Jewish-day banner's data: Hebcal in, one greeting out.
 *
 * Everything here fails silently. Hebcal is a free third-party API and the
 * banner is a nicety, so a network error, a timeout, a malformed response
 * or blocked localStorage all resolve to "no banner" — never an error
 * state, never a broken screen. There is no server or database involved:
 * the browser fetches a three-day window once per Jerusalem date and
 * caches the trimmed items in localStorage.
 */

/** The fields of a Hebcal item the banner reads; the rest is dropped. */
export interface HebcalItem {
  /** English name, e.g. "Asara B'Tevet" (present even with `lg=he`). */
  title_orig?: string;
  /** Hebrew name without nikud, e.g. "עשרה בטבת". */
  hebrew?: string;
  /** "2026-12-20" for all-day items, an ISO datetime for timed ones. */
  date: string;
  category: string;
  subcat?: string;
}

export interface DayName {
  he: string;
  en: string;
}

/** One small note after the greeting: a name, or a template with a time. */
export interface BannerNote {
  template: string;
  value?: string;
  name?: DayName;
  isTime?: boolean;
}

export interface JewishDayBannerData {
  /** Hebrew greeting template from constants; `{0}` is the day name. */
  greeting: string;
  name: DayName | null;
  notes: BannerNote[];
}

/** The calendar date in Jerusalem, as "yyyy-mm-dd". */
export const jerusalemDateKey = (now: Date): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: HEBCAL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

/** 0 = Sunday … 6 = Saturday, in Jerusalem. */
const jerusalemWeekday = (now: Date): number => {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: HEBCAL_TIME_ZONE,
    weekday: 'short',
  }).format(now);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
};

const shiftDateKey = (dateKey: string, days: number): string => {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const itemDateKey = (item: HebcalItem): string => item.date.slice(0, 10);
const itemTime = (item: HebcalItem): string | null =>
  item.date.includes('T') ? item.date.slice(11, 16) : null;
const itemInstant = (item: HebcalItem): number | null =>
  item.date.includes('T') ? new Date(item.date).getTime() : null;

const nameOf = (item: HebcalItem): DayName => ({
  he: item.hebrew ?? item.title_orig ?? '',
  en: item.title_orig ?? item.hebrew ?? '',
});

const timeNote = (template: string, item: HebcalItem | undefined): BannerNote | null => {
  const time = item ? itemTime(item) : null;
  return time ? { template, value: time, isTime: true } : null;
};

const nameNote = (item: HebcalItem | undefined): BannerNote | null =>
  item ? { template: JEWISH_DAY_TEXTS.plainDay, name: nameOf(item) } : null;

const compact = (notes: Array<BannerNote | null>): BannerNote[] =>
  notes.filter((note): note is BannerNote => note !== null);

/**
 * Picks the one greeting for today, or null on an ordinary day.
 *
 * Priority: a fast still in progress, then Yom Kippur / Tish'a B'Av, then
 * a major holiday (including its eve), then Shabbat (Friday and Saturday),
 * then Rosh Chodesh, then a minor or modern day. A fast that has already
 * ended falls through, so Ta'anit Esther gives way to Erev Purim in the
 * evening. Chanukah candle items are timed for the evening lighting, so
 * the banner follows the most recent lighting: before tonight's, it still
 * names yesterday's candles, which is the day being lived.
 */
export const selectJewishDayBanner = (
  items: HebcalItem[],
  now: Date,
): JewishDayBannerData | null => {
  const today = jerusalemDateKey(now);
  const tomorrow = shiftDateKey(today, 1);
  const on = (dateKey: string) => items.filter((item) => itemDateKey(item) === dateKey);
  const todayItems = on(today);

  const findToday = (predicate: (item: HebcalItem) => boolean) => todayItems.find(predicate);
  const candles = findToday((item) => item.category === 'candles');
  const havdalah = findToday((item) => item.category === 'havdalah');
  const roshChodesh = findToday((item) => item.category === 'roshchodesh');
  const fastBegins = findToday(
    (item) => item.category === 'zmanim' && item.subcat === 'fast' && item.title_orig === 'Fast begins',
  );
  const fastEnds = findToday(
    (item) => item.category === 'zmanim' && item.subcat === 'fast' && item.title_orig === 'Fast ends',
  );
  const majorToday = todayItems.filter(
    (item) => item.category === 'holiday' && item.subcat === 'major',
  );
  const erevMajor = majorToday.find((item) => item.title_orig?.startsWith('Erev '));
  const weekday = jerusalemWeekday(now);
  // A holiday or fast that falls on Shabbat still gets its greeting.
  const shabbatNote: BannerNote | null =
    weekday === 5 || weekday === 6 ? { template: JEWISH_DAY_TEXTS.shabbat } : null;

  const fastBanner = (item: HebcalItem): JewishDayBannerData | null => {
    const endsAt = fastEnds ? itemInstant(fastEnds) : null;
    if (endsAt !== null && now.getTime() > endsAt) return null;
    const beginsAt = fastBegins ? itemInstant(fastBegins) : null;
    return {
      greeting: JEWISH_DAY_TEXTS.fast,
      name: nameOf(item),
      notes: compact([
        beginsAt !== null && now.getTime() < beginsAt
          ? timeNote(JEWISH_DAY_TEXTS.beginsAt, fastBegins)
          : null,
        timeNote(JEWISH_DAY_TEXTS.endsAt, fastEnds),
        shabbatNote,
      ]),
    };
  };

  // Minor fasts (Asara B'Tevet, Tzom Gedaliah, Ta'anit Esther, …). Ta'anit
  // Bechorot has no fast-end item and shares its day with Erev Pesach; the
  // seder evening is the message that day, so the eve wins there.
  const minorFast = findToday((item) => item.category === 'holiday' && item.subcat === 'fast');
  if (minorFast && (fastEnds || !erevMajor)) {
    const banner = fastBanner(minorFast);
    if (banner) return banner;
  }

  // Chanukah, by the most recent candle lighting (see the note above), or
  // the all-day eighth day.
  const chanukah = items
    .filter((item) => item.title_orig?.startsWith('Chanukah'))
    .filter((item) => {
      const instant = itemInstant(item);
      if (instant === null) return itemDateKey(item) === today;
      return instant <= now.getTime() && now.getTime() - instant < 24 * 60 * 60 * 1000;
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  if (chanukah && !majorToday.some((item) => !item.title_orig?.startsWith('Chanukah'))) {
    return {
      greeting: JEWISH_DAY_TEXTS.chanukah,
      name: nameOf(chanukah),
      notes: compact([
        shabbatNote,
        nameNote(roshChodesh),
        timeNote(JEWISH_DAY_TEXTS.candleLighting, candles),
        timeNote(JEWISH_DAY_TEXTS.havdalah, havdalah),
      ]),
    };
  }

  const major = majorToday.find((item) => !item.title_orig?.startsWith('Chanukah'));
  if (major) {
    const title = major.title_orig ?? '';
    if (title === "Tish'a B'Av") {
      const banner = fastBanner(major);
      if (banner) return banner;
    } else {
      const greeting = title.startsWith('Erev ')
        ? title === 'Erev Yom Kippur'
          ? JEWISH_DAY_TEXTS.erevYomKippur
          : title === "Erev Tish'a B'Av"
            ? JEWISH_DAY_TEXTS.plainDay
            : title === 'Erev Rosh Hashana'
              ? JEWISH_DAY_TEXTS.roshHashana
              : title === 'Erev Purim'
                ? JEWISH_DAY_TEXTS.purim
                : JEWISH_DAY_TEXTS.holiday
        : title === 'Yom Kippur'
          ? JEWISH_DAY_TEXTS.yomKippur
          : title.includes('Rosh Hashana')
            ? JEWISH_DAY_TEXTS.roshHashana
            : title.includes("CH''M")
              ? JEWISH_DAY_TEXTS.cholHaMoed
              : title === 'Purim'
                ? JEWISH_DAY_TEXTS.purim
                : JEWISH_DAY_TEXTS.holiday;
      const isErev = title.startsWith('Erev ');
      return {
        greeting,
        name: nameOf(major),
        notes: compact([
          shabbatNote,
          nameNote(roshChodesh),
          // On an eve the useful time is when it starts; on the day itself,
          // when it ends (and tonight's lighting, for a second day or a
          // Shabbat that follows).
          isErev && (title === 'Erev Yom Kippur' || title === "Erev Tish'a B'Av")
            ? timeNote(JEWISH_DAY_TEXTS.fastBegins, candles)
            : null,
          timeNote(JEWISH_DAY_TEXTS.candleLighting, candles),
          isErev ? null : timeNote(JEWISH_DAY_TEXTS.havdalah, havdalah),
        ]),
      };
    }
  }

  if (weekday === 5 || weekday === 6) {
    // Friday looks ahead to tomorrow's parasha and special Shabbat;
    // Saturday names its own. Mevarchim (blessing the new month) rides
    // along on Saturday.
    const shabbatItems = weekday === 5 ? on(tomorrow) : todayItems;
    const parashat = shabbatItems.find((item) => item.category === 'parashat');
    const specialShabbat = shabbatItems.find(
      (item) => item.category === 'holiday' && item.subcat === 'shabbat',
    );
    const mevarchim = weekday === 6 ? findToday((item) => item.category === 'mevarchim') : undefined;
    return {
      greeting: JEWISH_DAY_TEXTS.shabbat,
      name: null,
      notes: compact([
        nameNote(specialShabbat),
        nameNote(parashat),
        nameNote(mevarchim),
        nameNote(roshChodesh),
        weekday === 5
          ? timeNote(JEWISH_DAY_TEXTS.candleLighting, candles)
          : timeNote(JEWISH_DAY_TEXTS.havdalah, havdalah),
      ]),
    };
  }

  if (roshChodesh) {
    return {
      greeting: JEWISH_DAY_TEXTS.roshChodesh,
      name: null,
      notes: compact([nameNote(roshChodesh)]),
    };
  }

  const special = findToday(
    (item) =>
      item.category === 'holiday' && (item.subcat === 'minor' || item.subcat === 'modern'),
  );
  if (special) {
    const title = special.title_orig ?? '';
    return {
      greeting: SOMBER_SPECIAL_DAYS.has(title)
        ? JEWISH_DAY_TEXTS.plainDay
        : FESTIVE_SPECIAL_DAYS.has(title)
          ? JEWISH_DAY_TEXTS.festiveDay
          : JEWISH_DAY_TEXTS.specialDay,
      name: nameOf(special),
      notes: [],
    };
  }

  // Yesterday is fetched only so a Chanukah evening resolves; it never
  // produces a banner of its own.
  return null;
};

const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** Keeps only the fields the banner reads, and only well-formed items. */
export const parseHebcalItems = (payload: unknown): HebcalItem[] | null => {
  if (!payload || typeof payload !== 'object') return null;
  const items = (payload as { items?: unknown }).items;
  if (!Array.isArray(items)) return null;
  const parsed: HebcalItem[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.date !== 'string' || typeof item.category !== 'string') continue;
    parsed.push({
      date: item.date,
      category: item.category,
      ...(typeof item.title_orig === 'string' ? { title_orig: item.title_orig } : {}),
      ...(typeof item.hebrew === 'string' ? { hebrew: item.hebrew } : {}),
      ...(typeof item.subcat === 'string' ? { subcat: item.subcat } : {}),
    });
  }
  return parsed;
};

export const buildHebcalUrl = (now: Date): string => {
  const today = jerusalemDateKey(now);
  const params = new URLSearchParams({
    v: '1',
    cfg: 'json',
    // Major, minor, modern, Rosh Chodesh, special Shabbatot, minor fasts,
    // the weekly parasha and candle-lighting/havdalah times.
    maj: 'on',
    min: 'on',
    mod: 'on',
    nx: 'on',
    ss: 'on',
    mf: 'on',
    s: 'on',
    c: 'on',
    M: 'on',
    i: 'on',
    lg: 'he',
    geonameid: HEBCAL_JERUSALEM_GEONAME_ID,
    start: shiftDateKey(today, -1),
    end: shiftDateKey(today, 1),
  });
  return `${HEBCAL_API_URL}?${params.toString()}`;
};

const readCache = (today: string): HebcalItem[] | null => {
  try {
    const raw = storage()?.getItem(`${JEWISH_DAY_CACHE_KEY_PREFIX}${today}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { date?: unknown; items?: unknown };
    if (parsed.date !== today) return null;
    return parseHebcalItems({ items: parsed.items });
  } catch {
    return null;
  }
};

const writeCache = (today: string, items: HebcalItem[]): void => {
  try {
    const store = storage();
    if (!store) return;
    // Drop earlier days so the cache stays one small entry.
    for (let index = store.length - 1; index >= 0; index -= 1) {
      const key = store.key(index);
      if (key?.startsWith(JEWISH_DAY_CACHE_KEY_PREFIX)) store.removeItem(key);
    }
    store.setItem(
      `${JEWISH_DAY_CACHE_KEY_PREFIX}${today}`,
      JSON.stringify({ date: today, items }),
    );
  } catch {
    // Private browsing or a full store: the banner just refetches tomorrow.
  }
};

/**
 * Today's items, from the daily cache when present. Resolves to null on
 * any failure — the caller renders nothing and the app carries on.
 */
export const loadJewishDayItems = async (
  now: Date,
  fetchFn: typeof fetch = fetch,
): Promise<HebcalItem[] | null> => {
  const today = jerusalemDateKey(now);
  const cached = readCache(today);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), HEBCAL_FETCH_TIMEOUT_MS);
    try {
      const response = await fetchFn(buildHebcalUrl(now), { signal: controller.signal });
      if (!response.ok) return null;
      const items = parseHebcalItems(await response.json());
      if (!items) return null;
      writeCache(today, items);
      return items;
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    return null;
  }
};

export const isDismissedForToday = (now: Date): boolean => {
  try {
    return storage()?.getItem(JEWISH_DAY_DISMISSED_KEY) === jerusalemDateKey(now);
  } catch {
    return false;
  }
};

export const dismissForToday = (now: Date): void => {
  try {
    storage()?.setItem(JEWISH_DAY_DISMISSED_KEY, jerusalemDateKey(now));
  } catch {
    // It will simply show again next visit.
  }
};
