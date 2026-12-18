import { NavLink } from 'react-router-dom';
import { IconHome, IconCheck, IconCalendar, IconBabyBottle, IconWallet } from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

/**
 * The five main screens in the app, in one row. Everything else lives in
 * the header: notifications behind the bell (with the unread badge),
 * settings behind its own icon, and the profile in the account menu.
 *
 * The active tab gets a filled pill behind its icon and a bold label, so
 * where you are is obvious at a glance and not just a color change.
 *
 * Ordered by priority: home (the overview) sits in the middle of the bar,
 * flanked by the most-used screens, budget and tasks, with the calendar and
 * the baby tracker at the edges.
 */
const navItems = [
  { to: '/app/calendar', icon: IconCalendar, label: t('יומן') },
  { to: '/app/budget', icon: IconWallet, label: t('תקציב') },
  { to: '/app', icon: IconHome, label: t('בית'), end: true },
  { to: '/app/tasks', icon: IconCheck, label: t('משימות') },
  { to: '/app/baby', icon: IconBabyBottle, label: t('תינוק') },
];

const MobileNav = () => {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2 text-[11px] transition-colors ${
              isActive ? 'font-bold text-forest' : 'font-medium text-ink-secondary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex items-center justify-center rounded-full px-5 py-1 transition-all duration-200 ${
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
