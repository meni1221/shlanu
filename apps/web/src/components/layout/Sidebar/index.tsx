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

// Same priority order as the mobile bottom nav: home, tasks and budget
// first, then calendar, and the baby routine while the family has a baby
// or the shopping list while it does not. Settings live in the account menu.

/**
 * Starts below the full-width header (matching `--header-height`) and the
 * brand now lives in that header, so there is no logo row here.
 */
const Sidebar = () => {
  const { hasBaby, profilesKnown } = useBabyProfiles();
  const lastItem =
    profilesKnown && !hasBaby
      ? { to: '/app/shopping', icon: IconShoppingCart, label: t('קניות') }
      : { to: '/app/baby', icon: IconBabyBottle, label: t('שגרת התינוק') };

  const navItems: Array<{ to: string; icon: typeof IconHome; label: string; end?: boolean }> = [
    { to: '/app', icon: IconHome, label: t('בית'), end: true },
    { to: '/app/tasks', icon: IconCheck, label: t('משימות') },
    { to: '/app/budget', icon: IconWallet, label: t('תקציב') },
    { to: '/app/calendar', icon: IconCalendar, label: t('יומן משפחתי') },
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
    <aside className="fixed bottom-0 start-0 top-[var(--header-height)] z-20 hidden w-60 flex-col border-e border-border bg-surface lg:flex">
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3 md:pt-6 lg:pt-8">
        {visibleItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;
