import { t } from '../../../lib/i18n';

/**
 * Chrome fires `beforeinstallprompt` on its own schedule after load; this is
 * how long the install offer waits for it before moving on, so a browser
 * that cannot install never blocks the notifications offer behind it.
 */
export const INSTALL_EVENT_GRACE_MS = 1600;
/** Let the dashboard paint (and the first-run tour finish) before popping up. */
export const START_DELAY_MS = 700;
export const TOUR_POLL_MS = 1500;

export const POST_LOGIN_PROMPTS_TEXT = {
  notificationsEnabled: t('ההתראות הופעלו במכשיר הזה'),
} as const;
