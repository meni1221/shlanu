/**
 * Anonymous usage counting, from the page's side.
 *
 * On each route change we tell our own server "this page was opened", and
 * the server adds one to that page's daily counter. Nothing identifying is
 * sent or stored: no user, no cookie, no device, no referrer, and the
 * server keeps no IP address with the count. There is no third-party
 * analytics service. The privacy policy says exactly this.
 *
 * The page name comes from a fixed mapping, so a URL with an id or token in
 * it (an invitation link, say) can never leak into a count.
 */

const PAGE_BY_PATH: Record<string, string> = {
  '/': 'page_landing',
  '/login': 'page_login',
  '/register': 'page_register',
  '/app': 'page_app_home',
  '/app/tasks': 'page_tasks',
  '/app/calendar': 'page_calendar',
  '/app/baby': 'page_baby',
  '/app/shopping': 'page_shopping',
  '/app/budget': 'page_budget',
  '/app/notifications': 'page_notifications',
  '/app/settings': 'page_settings',
  '/app/profile': 'page_profile',
};

/** The counted page name for a path, or null for pages we do not count. */
export const analyticsPageForPath = (pathname: string): string | null =>
  PAGE_BY_PATH[pathname] ?? null;

let lastCounted: string | null = null;

/** Counts one opening of the page at `pathname`; repeat calls are ignored. */
export const countPageView = (pathname: string): void => {
  const name = analyticsPageForPath(pathname);
  if (!name || name === lastCounted) {
    return;
  }
  lastCounted = name;

  // Fire and forget: counting must never slow or break the page.
  void fetch('/api/v1/analytics/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
    keepalive: true,
  }).catch(() => undefined);
};
