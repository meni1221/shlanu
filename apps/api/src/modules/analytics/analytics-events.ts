/**
 * The only usage events the server will count.
 *
 * Deliberately a fixed allowlist of page names: no free-form event names, no
 * properties, no user, family, IP address or device is stored with a count.
 * A row says only "this page was opened N times on this day", which cannot
 * be traced back to a person. Adding an event means adding it here, in the
 * web client, and in the privacy policy.
 */
export const ANALYTICS_EVENTS = [
  'page_landing',
  'page_login',
  'page_register',
  'page_app_home',
  'page_tasks',
  'page_calendar',
  'page_baby',
  'page_shopping',
  'page_budget',
  'page_notifications',
  'page_settings',
  'page_profile',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];
