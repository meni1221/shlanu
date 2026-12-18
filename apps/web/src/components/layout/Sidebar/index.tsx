import { NavLink } from 'react-router-dom';
import {
  IconHome,
  IconCheck,
  IconCalendar,
  IconBabyBottle,
  IconWallet,
  IconSettings,
} from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

// Same priority order as the mobile bottom nav: home, tasks and budget
// first, then calendar and baby, settings last.
const navItems = [
  { to: '/app', icon: IconHome, label: t('בית'), end: true },
  { to: '/app/tasks', icon: IconCheck, label: t('משימות') },
  { to: '/app/budget', icon: IconWallet, label: t('תקציב') },
  { to: '/app/calendar', icon: IconCalendar, label: t('יומן משפחתי') },
  { to: '/app/baby', icon: IconBabyBottle, label: t('שגרת התינוק') },
  { to: '/app/settings', icon: IconSettings, label: t('הגדרות') },
];

/**
 * Starts below the full-width header (matching `--header-height`) and the
 * brand now lives in that header, so there is no logo row here.
 */
const Sidebar = () => {
  return (
    <aside className="fixed bottom-0 start-0 top-[var(--header-height)] z-20 hidden w-60 flex-col border-e border-border bg-surface lg:flex">
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3 md:pt-6 lg:pt-8">
        {navItems.map((item) => (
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
