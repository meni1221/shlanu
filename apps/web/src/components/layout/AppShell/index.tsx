import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../Sidebar';
import Header from '../Header';
import Greeting from '../Greeting';
import JewishDayBanner from '../JewishDayBanner';
import MobileNav from '../MobileNav';
import ModeSwitch from '../ModeSwitch';
import PageTransition from '../PageTransition';
import PostLoginPrompts from '../../onboarding/PostLoginPrompts';
import { AppTour } from '../../onboarding';
import { LockScreen } from '../../security';
import { SkipLink } from '../../accessibility';
import { useSeo } from '../../../hooks/useSeo';
import { useAppLock } from '../../../hooks/useAppLock';
import { hasSeenTour, startTour } from '../../../lib/tour';
import { registerAppWebMcpTools, setWebMcpAppAccessEnabled } from '../../../lib/webmcp';
import { t } from '../../../lib/i18n';

/** Screen names, so the browser history and the tab title say where you are. */
const ROUTE_TITLES: Record<string, string> = {
  '/app': t('לוח בקרה'),
  '/app/tasks': t('משימות'),
  '/app/calendar': t('יומן'),
  '/app/baby': t('התינוק'),
  '/app/caregiver': t('התינוקות שלי'),
  '/app/shopping': t('קניות'),
  '/app/budget': t('תקציב'),
  '/app/notifications': t('התראות'),
  '/app/settings': t('הגדרות'),
  '/app/profile': t('פרופיל'),
};

/** The tour waits for the dashboard to paint; a modal over an empty page is a form. */
const TOUR_DELAY_MS = 900;

/**
 * The header spans the whole viewport and the sidebar starts underneath it,
 * so the top bar reads as one continuous strip on every screen size.
 *
 * The app sits behind a login, so it keeps itself out of search indexes.
 */
const AppShell = () => {
  const { pathname } = useLocation();
  const { locked, unlock } = useAppLock();

  useSeo({ title: ROUTE_TITLES[pathname] ?? t('האזור האישי'), noIndex: true });

  useEffect(() => {
    if (hasSeenTour()) return;

    const timer = window.setTimeout(startTour, TOUR_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    setWebMcpAppAccessEnabled(!locked);
    if (!locked) registerAppWebMcpTools({ isAuthenticated: true });
    return () => setWebMcpAppAccessEnabled(false);
  }, [locked]);

  return (
    <>
      {/* Above everything, including the offline banner: a locked app shows nothing. */}
      {locked && <LockScreen onUnlocked={unlock} />}

      {/* min-h-svh, not dvh: dvh grows when the iPhone Safari toolbar
          collapses mid-scroll, reflowing the shell and making the fixed
          bottom nav jump. svh is the stable small-viewport height. */}
      <div className="flex min-h-svh flex-col bg-canvas">
        <SkipLink />
        <Header />

        <div className="flex flex-1">
          <Sidebar />

          {/* min-w-0: without it, wide page content stretches this flex
              column past the viewport, the page drags sideways (RTL,
              Samsung Internet) and the fixed bottom nav looks displaced. */}
          <div className="flex min-w-0 flex-1 flex-col lg:ms-60">
            {/* Bottom padding clears the fixed mobile nav; desktop has none. */}
            <main className="min-w-0 flex-1 p-4 pb-24 md:p-6 md:pb-24 lg:p-8" id="main-content">
              <div className="mx-auto w-full min-w-0 max-w-content">
                {/* Fast, holiday, Shabbat and special-day greeting, when
                    today is one; renders nothing on an ordinary day. */}
                <JewishDayBanner />
                {/* Time-of-day greeting, on every signed-in screen. */}
                <Greeting />
                <ModeSwitch />
                {/* Only the page content transitions. Animating a wrapper
                    around the whole shell moved the sticky header on every
                    route change. */}
                <PageTransition>
                  <Outlet />
                </PageTransition>
              </div>
            </main>
            <MobileNav />
          </div>
        </div>
      </div>

      <AppTour />
      <PostLoginPrompts />
    </>
  );
};

export default AppShell;
