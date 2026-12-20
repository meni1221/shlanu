import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildHebcalUrl,
  dismissForToday,
  isDismissedForToday,
  jerusalemDateKey,
  loadJewishDayItems,
  parseHebcalItems,
  selectJewishDayBanner,
  type HebcalItem,
} from './hebcal';

const item = (partial: Partial<HebcalItem> & Pick<HebcalItem, 'date' | 'category'>): HebcalItem =>
  partial;

// Real Hebcal items for Asara B'Tevet, Sunday 2026-12-20 in Jerusalem.
const asaraBTevet: HebcalItem[] = [
  item({
    date: '2026-12-20T05:17:00+02:00',
    category: 'zmanim',
    subcat: 'fast',
    title_orig: 'Fast begins',
    hebrew: 'תחילת הצום',
  }),
  item({
    date: '2026-12-20',
    category: 'holiday',
    subcat: 'fast',
    title_orig: "Asara B'Tevet",
    hebrew: 'עשרה בטבת',
  }),
  item({
    date: '2026-12-20T16:54:00+02:00',
    category: 'zmanim',
    subcat: 'fast',
    title_orig: 'Fast ends',
    hebrew: 'סיום הצום',
  }),
];

describe('selectJewishDayBanner', () => {
  it('greets a fast with its end time, and stops after it ends', () => {
    const during = selectJewishDayBanner(asaraBTevet, new Date('2026-12-20T10:00:00+02:00'));
    expect(during?.greeting).toBe('צום קל — {0}');
    expect(during?.name).toEqual({ he: 'עשרה בטבת', en: "Asara B'Tevet" });
    expect(during?.notes).toEqual([{ template: 'מסתיים ב־{0}', value: '16:54', isTime: true }]);

    const after = selectJewishDayBanner(asaraBTevet, new Date('2026-12-20T17:30:00+02:00'));
    expect(after).toBeNull();
  });

  it('shows the fast start before it begins', () => {
    const before = selectJewishDayBanner(asaraBTevet, new Date('2026-12-20T04:00:00+02:00'));
    expect(before?.notes.map((note) => note.value)).toEqual(['05:17', '16:54']);
  });

  it('lets Erev Purim take over once Ta’anit Esther ends', () => {
    const items: HebcalItem[] = [
      item({ date: '2027-03-22T18:07:00+02:00', category: 'zmanim', subcat: 'fast', title_orig: 'Fast ends' }),
      item({ date: '2027-03-22', category: 'holiday', subcat: 'fast', title_orig: "Ta'anit Esther", hebrew: 'תענית אסתר' }),
      item({ date: '2027-03-22', category: 'holiday', subcat: 'major', title_orig: 'Erev Purim', hebrew: 'ערב פורים' }),
    ];
    expect(selectJewishDayBanner(items, new Date('2027-03-22T12:00:00+02:00'))?.greeting).toBe(
      'צום קל — {0}',
    );
    expect(selectJewishDayBanner(items, new Date('2027-03-22T19:00:00+02:00'))?.greeting).toBe(
      'פורים שמח — {0}',
    );
  });

  it('greets a major holiday and its eve with candle-lighting', () => {
    const erev: HebcalItem[] = [
      item({ date: '2026-09-25', category: 'holiday', subcat: 'major', title_orig: 'Erev Sukkot', hebrew: 'ערב סוכות' }),
      item({ date: '2026-09-25T17:52:00+03:00', category: 'candles', title_orig: 'Candle lighting' }),
    ];
    const banner = selectJewishDayBanner(erev, new Date('2026-09-25T10:00:00+03:00'));
    expect(banner?.greeting).toBe('חג שמח — {0}');
    // Erev Sukkot 2026 falls on a Friday, so Shabbat is greeted too.
    expect(banner?.notes).toEqual([
      { template: 'שבת שלום' },
      { template: 'הדלקת נרות {0}', value: '17:52', isTime: true },
    ]);
  });

  it('treats Yom Kippur and Tish’a B’Av as fasts, not holidays', () => {
    const yomKippur: HebcalItem[] = [
      item({ date: '2026-09-21', category: 'holiday', subcat: 'major', title_orig: 'Yom Kippur', hebrew: 'יום כיפור' }),
      item({ date: '2026-09-21T19:14:00+03:00', category: 'havdalah', title_orig: 'Havdalah' }),
    ];
    const banner = selectJewishDayBanner(yomKippur, new Date('2026-09-21T12:00:00+03:00'));
    expect(banner?.greeting).toBe('גמר חתימה טובה — {0}');
    expect(banner?.notes[0]?.value).toBe('19:14');

    const tisha: HebcalItem[] = [
      item({ date: '2026-07-23', category: 'holiday', subcat: 'major', title_orig: "Tish'a B'Av", hebrew: 'תשעה באב' }),
      item({ date: '2026-07-23T20:11:00+03:00', category: 'zmanim', subcat: 'fast', title_orig: 'Fast ends' }),
    ];
    expect(selectJewishDayBanner(tisha, new Date('2026-07-23T12:00:00+03:00'))?.greeting).toBe(
      'צום קל — {0}',
    );
    expect(selectJewishDayBanner(tisha, new Date('2026-07-23T21:00:00+03:00'))).toBeNull();
  });

  it('names Erev Tish’a B’Av plainly with the fast start', () => {
    const items: HebcalItem[] = [
      item({ date: '2026-07-22', category: 'holiday', subcat: 'major', title_orig: "Erev Tish'a B'Av", hebrew: 'ערב תשעה באב' }),
      item({ date: '2026-07-22T19:43:00+03:00', category: 'candles', title_orig: 'Candle lighting' }),
    ];
    const banner = selectJewishDayBanner(items, new Date('2026-07-22T12:00:00+03:00'));
    expect(banner?.greeting).toBe('{0}');
    expect(banner?.notes[0]).toEqual({
      template: 'הצום מתחיל ב־{0}',
      value: '19:43',
      isTime: true,
    });
  });

  it('greets Shabbat on Friday with the parasha and candle-lighting', () => {
    // Friday 2026-12-18; Parashat Vayigash is Saturday 2026-12-19.
    const items: HebcalItem[] = [
      item({ date: '2026-12-18T15:58:00+02:00', category: 'candles', title_orig: 'Candle lighting' }),
      item({ date: '2026-12-19', category: 'parashat', title_orig: 'Parashat Vayigash', hebrew: 'פרשת ויגש' }),
    ];
    const banner = selectJewishDayBanner(items, new Date('2026-12-18T10:00:00+02:00'));
    expect(banner?.greeting).toBe('שבת שלום');
    expect(banner?.notes).toEqual([
      { template: '{0}', name: { he: 'פרשת ויגש', en: 'Parashat Vayigash' } },
      { template: 'הדלקת נרות {0}', value: '15:58', isTime: true },
    ]);
  });

  it('greets Rosh Chodesh and special days, somber ones plainly', () => {
    const roshChodesh: HebcalItem[] = [
      item({ date: '2026-12-10', category: 'roshchodesh', title_orig: 'Rosh Chodesh Tevet', hebrew: 'ראש חודש טבת' }),
    ];
    const banner = selectJewishDayBanner(roshChodesh, new Date('2026-12-10T10:00:00+02:00'));
    expect(banner?.greeting).toBe('ראש חודש טוב');
    expect(banner?.notes[0]?.name?.he).toBe('ראש חודש טבת');

    const lag: HebcalItem[] = [
      item({ date: '2027-05-25', category: 'holiday', subcat: 'minor', title_orig: 'Lag BaOmer', hebrew: 'ל״ג בעומר' }),
    ];
    expect(selectJewishDayBanner(lag, new Date('2027-05-25T10:00:00+03:00'))?.greeting).toBe(
      '{0} שמח',
    );

    const zikaron: HebcalItem[] = [
      item({ date: '2027-05-11', category: 'holiday', subcat: 'modern', title_orig: 'Yom HaZikaron', hebrew: 'יום הזכרון' }),
    ];
    expect(selectJewishDayBanner(zikaron, new Date('2027-05-11T10:00:00+03:00'))?.greeting).toBe(
      '{0}',
    );
  });

  it('follows the most recent Chanukah lighting', () => {
    const items: HebcalItem[] = [
      item({ date: '2026-12-04T15:54:00+02:00', category: 'holiday', subcat: 'major', title_orig: 'Chanukah: 1 Candle', hebrew: 'חנוכה: א׳ נר' }),
      item({ date: '2026-12-05T17:14:00+02:00', category: 'holiday', subcat: 'major', title_orig: 'Chanukah: 2 Candles', hebrew: 'חנוכה: ב׳ נרות' }),
    ];
    // Before the first lighting (a Friday) only Shabbat is greeted;
    // Saturday daytime is still the first day; after havdalah the second
    // candle is lit.
    expect(
      selectJewishDayBanner(items, new Date('2026-12-04T10:00:00+02:00'))?.greeting,
    ).toBe('שבת שלום');
    expect(
      selectJewishDayBanner(items, new Date('2026-12-05T10:00:00+02:00'))?.name?.en,
    ).toBe('Chanukah: 1 Candle');
    expect(
      selectJewishDayBanner(items, new Date('2026-12-05T18:00:00+02:00'))?.name?.en,
    ).toBe('Chanukah: 2 Candles');
  });

  it('returns null on an ordinary day', () => {
    expect(selectJewishDayBanner([], new Date('2026-12-20T10:00:00+02:00'))).toBeNull();
    const kiddushLevana: HebcalItem[] = [
      item({ date: '2026-12-24T05:12:00+02:00', category: 'zmanim', subcat: 'kiddushLevana', title_orig: 'Latest Kiddush Levana' }),
    ];
    expect(
      selectJewishDayBanner(kiddushLevana, new Date('2026-12-24T10:00:00+02:00')),
    ).toBeNull();
  });
});

describe('Hebcal loading', () => {
  afterEach(() => vi.unstubAllGlobals());

  const fakeStorage = () => {
    const entries = new Map<string, string>();
    return {
      entries,
      get length() {
        return entries.size;
      },
      key: (index: number) => [...entries.keys()][index] ?? null,
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
      removeItem: (key: string) => entries.delete(key),
    };
  };

  const stubWindow = (storage: ReturnType<typeof fakeStorage>) => {
    vi.stubGlobal('window', {
      localStorage: storage,
      setTimeout,
      clearTimeout,
    });
  };

  it('builds a three-day Jerusalem URL on the Israeli calendar', () => {
    const url = new URL(buildHebcalUrl(new Date('2026-12-20T10:00:00+02:00')));
    expect(url.origin + url.pathname).toBe('https://www.hebcal.com/hebcal');
    expect(url.searchParams.get('cfg')).toBe('json');
    expect(url.searchParams.get('start')).toBe('2026-12-19');
    expect(url.searchParams.get('end')).toBe('2026-12-21');
    expect(url.searchParams.get('i')).toBe('on');
    expect(url.searchParams.get('mf')).toBe('on');
    expect(url.searchParams.get('nx')).toBe('on');
  });

  it('uses the Jerusalem date, not the device date', () => {
    // 23:30 UTC is already the next day in Jerusalem.
    expect(jerusalemDateKey(new Date('2026-12-20T23:30:00Z'))).toBe('2026-12-21');
  });

  it('caches for the day and serves the cache without fetching', async () => {
    const storage = fakeStorage();
    stubWindow(storage);
    const now = new Date('2026-12-20T10:00:00+02:00');
    const fetchFn = vi.fn(async () => ({
      ok: true,
      json: async () => ({ items: asaraBTevet }),
    })) as unknown as typeof fetch;

    await expect(loadJewishDayItems(now, fetchFn)).resolves.toEqual(asaraBTevet);
    await expect(loadJewishDayItems(now, fetchFn)).resolves.toEqual(asaraBTevet);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect([...storage.entries.keys()]).toEqual(['shlanu:jewish-day:v1:2026-12-20']);
  });

  it('fails silently on network errors, bad status and bad payloads', async () => {
    stubWindow(fakeStorage());
    const now = new Date('2026-12-20T10:00:00+02:00');
    const rejecting = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const badStatus = vi.fn(async () => ({
      ok: false,
      json: async () => ({}),
    })) as unknown as typeof fetch;
    const badPayload = vi.fn(async () => ({
      ok: true,
      json: async () => ({ nope: true }),
    })) as unknown as typeof fetch;

    await expect(loadJewishDayItems(now, rejecting)).resolves.toBeNull();
    await expect(loadJewishDayItems(now, badStatus)).resolves.toBeNull();
    await expect(loadJewishDayItems(now, badPayload)).resolves.toBeNull();
    expect(parseHebcalItems(null)).toBeNull();
    expect(parseHebcalItems({ items: [{ date: 5 }, { date: '2026-12-20', category: 'holiday' }] })).toEqual([
      { date: '2026-12-20', category: 'holiday' },
    ]);
  });

  it('remembers dismissal for the day only', () => {
    stubWindow(fakeStorage());
    const today = new Date('2026-12-20T10:00:00+02:00');
    expect(isDismissedForToday(today)).toBe(false);
    dismissForToday(today);
    expect(isDismissedForToday(today)).toBe(true);
    expect(isDismissedForToday(new Date('2026-12-21T10:00:00+02:00'))).toBe(false);
  });

  it('survives blocked localStorage', async () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('blocked');
      },
      setTimeout,
      clearTimeout,
    });
    const now = new Date('2026-12-20T10:00:00+02:00');
    expect(isDismissedForToday(now)).toBe(false);
    expect(() => dismissForToday(now)).not.toThrow();
    const fetchFn = vi.fn(async () => ({
      ok: true,
      json: async () => ({ items: asaraBTevet }),
    })) as unknown as typeof fetch;
    await expect(loadJewishDayItems(now, fetchFn)).resolves.toEqual(asaraBTevet);
  });
});
