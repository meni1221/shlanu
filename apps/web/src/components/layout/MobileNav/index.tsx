import { NavLink, useLocation } from 'react-router-dom';
import {
  IconHome,
  IconCheck,
  IconCalendar,
  IconBabyBottle,
  IconShoppingCart,
  IconWallet,
  IconSettings,
} from '@tabler/icons-react';
import { useBabyProfiles } from '../../../hooks/useBabyProfiles';
import { t } from '../../../lib/i18n';
import './style.scss';

/**
 * The five main screens in the app, in one row. Everything else lives in
 * the header: notifications behind the bell (with the unread badge),
 * and settings and the profile in the account menu.
 *
 * The active tab gets a filled pill behind its icon and a bold label, so
 * where you are is obvious at a glance and not just a color change.
 *
 * Ordered by priority: home (the overview) sits in the middle of the bar,
 * flanked by the most-used screens, budget and tasks, with the calendar at
 * one edge and, at the other, the baby tracker while the family has a baby
 * and the shopping list while it does not.
 */
const MobileNav = () => {
  const { hasBaby, profilesKnown } = useBabyProfiles();
  // Until the server answers, keep the baby tab: swapping it away and back
  // on every load would be worse than one late swap for a family with no baby.
  const lastItem =
    profilesKnown && !hasBaby
      ? { to: '/app/shopping', icon: IconShoppingCart, label: t('קניות') }
      : { to: '/app/baby', icon: IconBabyBottle, label: t('תינוק') };

  const navItems: Array<{ to: string; icon: typeof IconHome; label: string; end?: boolean }> = [
    { to: '/app/calendar', icon: IconCalendar, label: t('יומן') },
    { to: '/app/budget', icon: IconWallet, label: t('תקציב') },
    { to: '/app', icon: IconHome, label: t('בית'), end: true },
    { to: '/app/tasks', icon: IconCheck, label: t('משימות') },
    lastItem,
  ];

  // Caregiver mode: only the babies and settings. The family's shopping,
  // budget, calendar and tasks are not part of this mode at all.
  const { pathname } = useLocation();
  const visibleItems = pathname.startsWith('/app/caregiver')
    ? [
        { to: '/app/caregiver', icon: IconBabyBottle, label: t('התינוקות שלי') },
        { to: '/app/settings', icon: IconSettings, label: t('הגדרות') },
      ]
    : navItems;

  return (
    <nav className="mobile-nav fixed inset-x-0 bottom-0 z-30 flex w-full max-w-full border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      {visibleItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2 text-[11px] transition-colors ${
              isActive ? 'font-bold text-forest-text' : 'font-medium text-ink-secondary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex max-w-full min-w-0 items-center justify-center rounded-full px-5 py-1 transition-all duration-200 ${
                  isActive ? 'bg-forest text-white' : 'bg-transparent'
                }`}
              >
                <item.icon className="h-6 w-6 shrink-0" />
              </span>
              <span className="w-full truncate text-center leading-tight">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};

export default MobileNav;
