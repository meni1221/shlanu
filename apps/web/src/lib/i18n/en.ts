import { EN_AUTH } from './translations/auth';
import { EN_FAMILY } from './translations/family';
import { EN_TASKS } from './translations/tasks';
import { EN_SHOPPING } from './translations/shopping';
import { EN_CALENDAR } from './translations/calendar';
import { EN_BABY } from './translations/baby';
import { EN_BUDGET } from './translations/budget';
import { EN_NOTIFICATIONS } from './translations/notifications';
import { EN_DASHBOARD } from './translations/dashboard';
import { EN_SETTINGS } from './translations/settings';
import { EN_LEGAL } from './translations/legal';
import { EN_LANDING } from './translations/landing';
import { EN_COMMON } from './translations/common';

/**
 * English translations, keyed by the Hebrew source string (gettext style).
 *
 * The Hebrew text in the components is the source of truth: `t('משימות')`
 * renders the Hebrew in Hebrew mode and looks the string up here in English
 * mode, falling back to the source when an entry is missing. That keeps the
 * Hebrew UI readable in code and makes untranslated strings obvious instead
 * of breaking the screen. Placeholders use `{0}`, `{1}`, … or `{name}`.
 * Server messages are included too: the API sends Hebrew text and the web
 * client maps the known messages through this same dictionary.
 *
 * The entries themselves live in per-domain sections under `./translations/`
 * (auth, family, tasks, …) and are merged here into the one dictionary the
 * rest of the app reads. Add a new string to its domain's section.
 */
export const EN_TRANSLATIONS: Record<string, string> = {
  ...EN_AUTH,
  ...EN_FAMILY,
  ...EN_TASKS,
  ...EN_SHOPPING,
  ...EN_CALENDAR,
  ...EN_BABY,
  ...EN_BUDGET,
  ...EN_NOTIFICATIONS,
  ...EN_DASHBOARD,
  ...EN_SETTINGS,
  ...EN_LEGAL,
  ...EN_LANDING,
  ...EN_COMMON,
};
