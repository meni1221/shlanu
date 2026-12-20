import { t } from '../../../lib/i18n';

export type ConnectionState = 'connected' | 'syncing' | 'disconnected' | 'unavailable';

/** Label per connection state; the colours live in style.scss next to this file. */
export const STATUS_PILL_LABELS: Record<ConnectionState, string> = {
  connected: t('מחובר'),
  syncing: t('מסנכרן…'),
  disconnected: t('לא מחובר'),
  unavailable: t('לא זמין'),
};
