import { useEffect, useRef, useState } from 'react';
import {
  IconBell,
  IconCompass,
  IconLifebuoy,
  IconLogout,
  IconSettings,
  IconUser,
} from '@tabler/icons-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useLogout } from '../../../hooks/useAuth';
import { useUnreadCount } from '../../../hooks/useUnreadCount';
import { startTour } from '../../../lib/tour';
import { CONTACT_EMAIL_HREF } from '../../../lib/contact';
import BrandLogo from '../../ui/BrandLogo';
import { t } from '../../../lib/i18n';

const Header = () => {
  const { user } = useAuth();
  const unreadCount = useUnreadCount();
  const logout = useLogout();
  const navigate = useNavigate();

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

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  // px sizes throughout the header: it is a fixed-height strip, so the
  // accessibility font-size setting must not inflate its controls past
  // its height or clip the unread badge.
  return (
    <header className="sticky top-0 z-30 flex h-[var(--header-height)] shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 pt-[env(safe-area-inset-top,0px)] md:px-6">
      <BrandLogo to="/app" size="lg" />

      <div className="flex items-center gap-[8px] md:gap-[12px]">
        <Link
          to="/app/notifications"
          className="relative flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-4 text-ink-secondary transition-colors hover:bg-cream hover:text-ink"
          aria-label={unreadCount > 0 ? t('התראות, {0} שלא נקראו', [unreadCount]) : t('התראות')}
        >
          <IconBell className="h-[20px] w-[20px]" />
          {unreadCount > 0 && (
            <span className="absolute -top-[4px] -end-[4px] flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-error px-[4px] text-[11px] font-semibold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        {/* Help is one tap away on every screen, not buried in Settings. */}
        <a
          href={CONTACT_EMAIL_HREF}
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-4 text-ink-secondary transition-colors hover:bg-cream hover:text-ink"
          aria-label={t('עזרה ופידבק')}
          title={t('עזרה ופידבק')}
        >
          <IconLifebuoy className="h-[20px] w-[20px]" />
        </a>

        {/* Settings live in the account menu below; no separate gear here. */}
        <div className="relative" ref={menuRef}>
          {/* The initials are the trigger; the name lives inside the menu. */}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label={t('חשבון: {0}', [user?.displayName ?? t('משתמש')])}
            title={user?.displayName ?? t('החשבון שלי')}
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-sage-light text-[16px] font-semibold text-forest transition-colors hover:bg-sand"
          >
            {user?.displayName?.charAt(0) ?? '?'}
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute end-0 top-full z-30 mt-2 w-[240px] max-w-[calc(100vw-32px)] overflow-hidden rounded-12 border border-border bg-surface shadow-modal"
            >
              <div className="border-b border-border px-4 py-3">
                <p className="truncate text-base font-semibold text-ink">
                  {user?.displayName ?? t('משתמש')}
                </p>
                <p className="truncate text-sm text-ink-secondary">{user?.email}</p>
              </div>

              <Link
                to="/app/profile"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-3 text-base text-ink transition-colors hover:bg-cream"
              >
                <IconUser className="h-5 w-5 text-ink-secondary" />
                {t('הפרופיל שלי')}
              </Link>

              <Link
                to="/app/settings"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 border-t border-border px-4 py-3 text-base text-ink transition-colors hover:bg-cream"
              >
                <IconSettings className="h-5 w-5 text-ink-secondary" />
                {t('הגדרות')}
              </Link>

              <a
                href={CONTACT_EMAIL_HREF}
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 border-t border-border px-4 py-3 text-base text-ink transition-colors hover:bg-cream"
              >
                <IconLifebuoy className="h-5 w-5 text-ink-secondary" />
                {t('עזרה ופידבק')}
                <span dir="ltr" className="ms-auto text-xs text-ink-secondary">
                  support@shlanu.com
                </span>
              </a>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  startTour();
                }}
                className="flex w-full items-center gap-3 border-t border-border px-4 py-3 text-start text-base text-ink transition-colors hover:bg-cream"
              >
                <IconCompass className="h-5 w-5 text-ink-secondary" />
                {t('סיור במערכת')}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 border-t border-border px-4 py-3 text-start text-base text-error transition-colors hover:bg-cream"
              >
                <IconLogout className="h-5 w-5" />
                {t('התנתקות')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
