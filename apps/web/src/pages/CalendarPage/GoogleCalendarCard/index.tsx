import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconBrandGoogle,
  IconCalendarCheck,
  IconChevronDown,
  IconChevronUp,
  IconClock,
  IconCloudOff,
  IconInfoCircle,
  IconLink,
  IconRefresh,
  IconShieldCheck,
  IconUnlink,
} from '@tabler/icons-react';
import { api } from '../../../lib/api';
import { errorMessage } from '../../../lib/errorMessage';
import { formatDateTime } from '../../../lib/format';
import { useToast } from '../../../hooks/useToast';
import { useConfirm } from '../../../hooks/useConfirm';
import type { GoogleCalendarStatus, GoogleCalendarSyncResult } from '../../../lib/types';
import StatusPill, { type ConnectionState } from './StatusPill';
import { t } from '../../../lib/i18n';

const STATUS_KEY = ['calendar', 'google', 'status'];

/** What the two-way sync actually does, shown before connecting. */
const SYNC_BENEFITS = [
  {
    icon: IconArrowsExchange,
    text: t('אירועים עוברים בשני הכיוונים — מ-Google לכאן ומכאן ל-Google'),
  },
  {
    icon: IconCalendarCheck,
    text: t('הסנכרון אוטומטי כל רבע שעה, ואפשר גם לסנכרן מיד בלחיצה על "סנכרן עכשיו"'),
  },
  {
    icon: IconShieldCheck,
    text: t('אפשר לנתק בכל עת, והאירועים שכבר נמשכו נשארים כאן'),
  },
];

/**
 * The warning shown before connecting, in plain words: the sync covers the
 * account's primary calendar as a whole, so everything in it — personal
 * events included — becomes visible to the whole family, and deleting a
 * synced event deletes it in Google too.
 */
const SyncWarning = () => (
  <div
    className="mt-4 flex items-start gap-2 rounded-8 bg-error-light p-3 text-sm text-ink"
    role="note"
  >
    <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
    <p>
      {t(
        'שימו לב: החיבור מסנכרן את היומן הראשי של חשבון Google. כל האירועים שבו — כולל אירועים אישיים — ייראו לכל בני המשפחה ביומן שלנו. אירועים שתיצרו כאן יופיעו גם ב-Google, ומחיקת אירוע מסונכרן תמחק אותו גם מיומן Google.',
      )}
    </p>
  </div>
);

/** Card header shared by every state: Google mark, title and the status pill. */
const CardHeader = ({ state, connected }: { state: ConnectionState; connected: boolean }) => (
  <div className="flex items-center gap-3">
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
        connected ? 'bg-forest text-white' : 'bg-cream text-forest'
      }`}
      aria-hidden="true"
    >
      <IconBrandGoogle className="h-5 w-5" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-base font-semibold text-ink">{t('יומן Google')}</p>
      <p className="text-xs text-ink-secondary">{t('סנכרון דו-כיווני של אירועי המשפחה')}</p>
    </div>
    <StatusPill state={state} />
  </div>
);

/** Placeholder while the connection status loads, so the page does not jump. */
const LoadingCard = () => (
  <div className="card mb-6" aria-busy="true">
    <span className="sr-only" role="status">
      {t('בודק את מצב החיבור ליומן Google…')}
    </span>
    <div className="flex animate-pulse items-center gap-3" aria-hidden="true">
      <span className="h-11 w-11 shrink-0 rounded-full bg-cream" />
      <span className="flex-1 space-y-2">
        <span className="block h-4 w-28 rounded bg-cream" />
        <span className="block h-3 w-44 max-w-full rounded bg-cream" />
      </span>
      <span className="h-6 w-16 shrink-0 rounded bg-cream" />
    </div>
  </div>
);

/** Shown when the status itself could not be loaded, with a way to retry. */
const ErrorCard = ({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) => (
  <div className="card mb-6">
    <div className="flex items-center gap-3">
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-error-light text-error"
        aria-hidden="true"
      >
        <IconAlertTriangle className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold text-ink">{t('יומן Google')}</p>
        <p className="text-sm text-ink-secondary">{t('לא הצלחנו לבדוק את מצב החיבור כרגע.')}</p>
      </div>
    </div>
    <button
      type="button"
      className="btn-secondary btn-sm mt-4"
      disabled={retrying}
      onClick={onRetry}
    >
      <IconRefresh className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
      {retrying ? t('בודק…') : t('נסו שוב')}
    </button>
  </div>
);

/**
 * The Google Calendar connection card.
 *
 * Only the family owner can connect, sync or disconnect; everyone else sees
 * the current status so it is clear where the pulled events come from.
 *
 * Once connected the sync runs on its own every quarter hour, so the card
 * collapses to a single status line; the account, the explanation and the
 * sync/disconnect actions live behind "sync details". The full card stays
 * for the not-connected state, where connecting needs the attention.
 */
const GoogleCalendarCard = () => {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [expanded, setExpanded] = useState(false);

  const {
    data: status,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: STATUS_KEY,
    queryFn: async () =>
      (await api.get<{ data: GoogleCalendarStatus }>('/api/v1/calendar/google/status')).data,
  });

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: STATUS_KEY });
    void client.invalidateQueries({ queryKey: ['calendar'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const connect = useMutation({
    mutationFn: async () =>
      (await api.get<{ data: { url: string } }>('/api/v1/calendar/google/connect')).data.url,
    onSuccess: (url) => {
      window.location.assign(url);
    },
    onError: (error) => toast.error(t('התחברות ליומן Google נכשלה'), errorMessage(error)),
  });

  const sync = useMutation({
    mutationFn: async () =>
      (await api.post<{ data: GoogleCalendarSyncResult }>('/api/v1/calendar/google/sync')).data,
    onSuccess: (result) => {
      invalidate();
      toast.success(
        t('היומן סונכרן'),
        t('נשלחו {0} · נמשכו {1} · עודכנו {2} · נמחקו {3}', [
          result.pushed,
          result.pulled,
          result.updated,
          result.deleted,
        ]),
      );
    },
    onError: (error) => toast.error(t('סנכרון יומן Google נכשל'), errorMessage(error)),
  });

  const disconnect = useMutation({
    mutationFn: () => api.del('/api/v1/calendar/google'),
    onSuccess: () => {
      invalidate();
      toast.success(t('יומן Google נותק'));
    },
    onError: (error) => toast.error(t('ניתוק יומן Google נכשל'), errorMessage(error)),
  });

  const askDisconnect = async () => {
    const ok = await confirm({
      title: t('לנתק את יומן Google?'),
      description: t(
        'אירועים שכבר נמשכו נשארים ביומן שלנו ולא ימשיכו להתעדכן מול Google. אפשר לחבר מחדש בכל עת.',
      ),
      confirmLabel: t('ניתוק'),
      tone: 'danger',
    });
    if (ok) disconnect.mutate();
  };

  if (isLoading) return <LoadingCard />;
  if (isError || !status) {
    return <ErrorCard onRetry={() => void refetch()} retrying={isFetching} />;
  }

  const busy = connect.isPending || sync.isPending || disconnect.isPending;
  const state: ConnectionState = !status.configured
    ? 'unavailable'
    : sync.isPending
      ? 'syncing'
      : status.connected
        ? 'connected'
        : 'disconnected';

  const lastSyncText = sync.isPending
    ? t('מסנכרן עכשיו מול Google…')
    : status.lastSyncedAt
      ? t('סנכרון אחרון: {0}', [formatDateTime(status.lastSyncedAt)])
      : t('עדיין לא בוצע סנכרון');

  if (status.connected && !expanded) {
    return (
      <section className="card mb-4 p-3" aria-label={t('חיבור יומן Google')}>
        <div className="flex items-center gap-3">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-white"
            aria-hidden="true"
          >
            <IconBrandGoogle className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="text-sm font-semibold text-ink">{t('יומן Google מחובר')}</p>
            <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
              <IconClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {lastSyncText}
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost btn-sm shrink-0"
            aria-expanded={false}
            onClick={() => setExpanded(true)}
          >
            {t('פרטי סנכרון')}
            <IconChevronDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card mb-6" aria-label={t('חיבור יומן Google')}>
      <CardHeader state={state} connected={status.connected} />

      {!status.configured && (
        <p className="mt-4 flex items-start gap-2 text-sm text-ink-secondary">
          <IconCloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t('חיבור ליומן Google אינו מוגדר בשרת כרגע. נסו שוב מאוחר יותר.')}
        </p>
      )}

      {status.configured && !status.connected && (
        <>
          <SyncWarning />

          <ul className="mt-4 space-y-2">
            {SYNC_BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-2 text-sm text-ink-secondary">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>

          {status.canManage ? (
            <button
              type="button"
              className="btn-primary mt-5 w-full sm:w-auto"
              disabled={busy}
              onClick={() => connect.mutate()}
            >
              {connect.isPending ? (
                <IconRefresh className="h-4 w-4 animate-spin" />
              ) : (
                <IconLink className="h-4 w-4" />
              )}
              {connect.isPending ? t('מעביר ל-Google…') : t('חיבור ליומן Google')}
            </button>
          ) : (
            <p className="mt-4 flex items-start gap-2 text-sm text-ink-secondary">
              <IconInfoCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('רק בעל/ת המשפחה יכול/ה לחבר את יומן Google.')}
            </p>
          )}
        </>
      )}

      {status.connected && (
        <>
          <div className="mt-4 space-y-1.5 text-sm text-ink-secondary" aria-live="polite">
            <p>
              {t('מחובר')}
              {status.accountEmail && (
                <>
                  {t(' לחשבון ')}
                  <span dir="ltr" className="font-medium text-ink">
                    {status.accountEmail}
                  </span>
                </>
              )}
            </p>
            <p className="flex items-center gap-1.5 text-xs">
              <IconClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {lastSyncText}
            </p>
            <p className="text-xs">
              {t(
                'הסנכרון אוטומטי כל רבע שעה, ואפשר גם לסנכרן מיד. אירועים מהיומן הראשי של החשבון נראים לכל בני המשפחה.',
              )}
            </p>
          </div>

          {status.canManage ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary flex-1 sm:flex-none"
                disabled={busy}
                onClick={() => sync.mutate()}
              >
                <IconRefresh className={`h-4 w-4 ${sync.isPending ? 'animate-spin' : ''}`} />
                {sync.isPending ? t('מסנכרן…') : t('סנכרן עכשיו')}
              </button>
              <button
                type="button"
                className="btn-ghost text-error hover:bg-error-light active:bg-error-light"
                disabled={busy}
                onClick={() => void askDisconnect()}
              >
                <IconUnlink className="h-4 w-4" />
                {disconnect.isPending ? t('מנתק…') : t('ניתוק')}
              </button>
            </div>
          ) : (
            <p className="mt-4 flex items-start gap-2 text-sm text-ink-secondary">
              <IconInfoCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('רק בעל/ת המשפחה יכול/ה לסנכרן או לנתק את יומן Google.')}
            </p>
          )}

          <button
            type="button"
            className="btn-ghost btn-sm mt-3"
            aria-expanded={true}
            onClick={() => setExpanded(false)}
          >
            {t('הסתרת פרטים')}
            <IconChevronUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  );
};

export default GoogleCalendarCard;
