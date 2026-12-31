import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IconBabyBottle,
  IconCalendar,
  IconChevronDown,
  IconPlus,
} from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

const chipClass =
  'btn-sm flex-1 gap-1 rounded-full px-2 text-[0.8125rem] sm:flex-none sm:px-4';

/** Brings the shopping card's add field into view and puts the cursor in it. */
const focusShoppingAdd = () => {
  const input = document.getElementById('shopping-add');
  if (!input) return;
  input.focus({ preventScroll: true });
  input.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

/**
 * The small action row at the top of the dashboard. The everyday actions
 * (task, expense, shopping item) stay visible; the less immediate ones
 * (event, baby log) live under "עוד". Each action opens its creation form
 * directly — the `?new=` deep links are consumed by the target page, and
 * shopping focuses the add field already on this screen.
 */
const QuickActions = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the menu on Escape or on a click outside of it.
  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [menuOpen]);

  return (
    <nav aria-label={t('פעולות מהירות')} className="mb-4 flex items-center gap-2">
      <Link
        to="/app/tasks?new=1"
        aria-label={t('הוסף משימה')}
        className={`btn-primary ${chipClass}`}
      >
        <IconPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t('משימה')}
      </Link>
      <Link
        to="/app/budget?new=expense"
        aria-label={t('הוסף הוצאה')}
        className={`btn-secondary ${chipClass}`}
      >
        <IconPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t('הוצאה')}
      </Link>
      <button
        type="button"
        onClick={focusShoppingAdd}
        aria-label={t('הוספת פריט לרשימת הקניות')}
        className={`btn-secondary ${chipClass}`}
      >
        <IconPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t('קניות')}
      </button>

      <div className="relative flex-1 sm:flex-none" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className={`btn-ghost w-full bg-cream text-forest-text hover:bg-sand ${chipClass}`}
        >
          {t('עוד')}
          <IconChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute end-0 top-full z-30 mt-2 max-h-[calc(100dvh-10rem)] w-52 max-w-[calc(100vw-32px)] overflow-y-auto overscroll-contain rounded-12 border border-border bg-surface shadow-modal"
          >
            <Link
              to="/app/calendar?new=1"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 px-4 py-3 text-sm text-ink transition-colors hover:bg-cream"
            >
              <IconCalendar className="h-5 w-5 text-forest-text" aria-hidden="true" />
              {t('הוסף אירוע')}
            </Link>
            <Link
              to="/app/baby?new=1"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 border-t border-border px-4 py-3 text-sm text-ink transition-colors hover:bg-cream"
            >
              <IconBabyBottle className="h-5 w-5 text-forest-text" aria-hidden="true" />
              {t('רשום פעילות')}
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default QuickActions;
