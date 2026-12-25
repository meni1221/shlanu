import { useEffect, useState } from 'react';
import { IconSparkles, IconX } from '@tabler/icons-react';
import { t } from '../../../lib/i18n';
import { getStoredLocale } from '../../../lib/locale';
import { JEWISH_DAY_TEXTS } from './constants';
import {
  dismissForToday,
  isDismissedForToday,
  jerusalemDateKey,
  loadJewishDayItems,
  selectJewishDayBanner,
  type DayName,
  type HebcalItem,
} from './hebcal';

/**
 * A subtle greeting for a fast, a holiday, Shabbat, Rosh Chodesh or another
 * special day, at the top of every signed-in screen.
 *
 * The data comes from Hebcal's free API, fetched by the browser once a day
 * and cached in localStorage (see `hebcal.ts`). Any failure — offline,
 * timeout, a changed response — renders nothing: this banner must never
 * get in the way of the app. Dismissing it hides it for the rest of the
 * Jerusalem date; a new day may bring a new greeting.
 */
const JewishDayBanner = () => {
  const [items, setItems] = useState<HebcalItem[] | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [isDismissed, setIsDismissed] = useState(() => isDismissedForToday(new Date()));

  useEffect(() => {
    let isCancelled = false;
    let loadedFor = '';

    const load = () => {
      const current = new Date();
      const today = jerusalemDateKey(current);
      setNow(current);
      setIsDismissed(isDismissedForToday(current));
      if (loadedFor === today) return;
      loadedFor = today;
      void loadJewishDayItems(current).then((loaded) => {
        if (isCancelled) return;
        // A failed fetch retries on the next minute tick instead of
        // giving up for the day; a success is cached for the date.
        if (!loaded) loadedFor = '';
        setItems(loaded);
      });
    };

    load();
    // A screen left open across a fast's end, candle-lighting or midnight
    // follows within a minute, refetching only when the date rolls over.
    const timer = window.setInterval(load, 60_000);
    return () => {
      isCancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (isDismissed || !items) return null;

  const banner = selectJewishDayBanner(items, now);
  if (!banner) return null;

  const locale = getStoredLocale();
  const localize = (name: DayName) => (locale === 'en' ? name.en : name.he);
  const greeting = banner.name
    ? t(banner.greeting, [localize(banner.name)])
    : t(banner.greeting);
  const notes = banner.notes.map((note) =>
    note.name ? localize(note.name) : t(note.template, [note.value ?? '']),
  );
  if (banner.notes.some((note) => note.isTime)) {
    notes.push(t(JEWISH_DAY_TEXTS.jerusalemTime));
  }

  const dismiss = () => {
    dismissForToday(new Date());
    setIsDismissed(true);
  };

  return (
    <div
      role="status"
      className="mb-3 flex items-center gap-2.5 rounded-12 border border-border bg-sage-light px-3 py-2"
    >
      <IconSparkles className="h-4 w-4 shrink-0 text-forest-text" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm text-ink">
        <span className="font-semibold">{greeting}</span>
        {notes.length > 0 && (
          <span className="text-ink-secondary"> · {notes.join(' · ')}</span>
        )}
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t(JEWISH_DAY_TEXTS.dismissForToday)}
        className="shrink-0 rounded-full p-1 text-ink-secondary transition-colors hover:bg-surface hover:text-ink"
      >
        <IconX className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};

export default JewishDayBanner;
