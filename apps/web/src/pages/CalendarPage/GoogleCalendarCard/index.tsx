import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IconBrandGoogle,
  IconCloudDownload,
  IconLink,
  IconRefresh,
  IconUnlink,
} from '@tabler/icons-react';
import { api } from '../../../lib/api';
import { errorMessage } from '../../../lib/errorMessage';
import { formatDate } from '../../../lib/format';
import { useToast } from '../../../hooks/useToast';
import { useConfirm } from '../../../hooks/useConfirm';
import type { GoogleCalendarStatus, GoogleCalendarSyncResult } from '../../../lib/types';

const STATUS_KEY = ['calendar', 'google', 'status'];

/**
 * The Google Calendar connection card.
 *
 * Only the family owner can connect, sync or disconnect; everyone else sees
 * the current status so it is clear where the pulled events come from.
 */
const GoogleCalendarCard = () => {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const { data: status, isLoading } = useQuery({
    queryKey: STATUS_KEY,
    queryFn: async () =>
      (
        await api.get<{ data: GoogleCalendarStatus }>('/api/v1/calendar/google/status')
      ).data,
  });

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: STATUS_KEY });
    void client.invalidateQueries({ queryKey: ['calendar'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const connect = useMutation({
    mutationFn: async () =>
      (
        await api.get<{ data: { url: string } }>('/api/v1/calendar/google/connect')
      ).data.url,
    onSuccess: (url) => {
      window.location.assign(url);
    },
    onError: (error) => toast.error('התחברות ליומן Google נכשלה', errorMessage(error)),
  });

  const sync = useMutation({
    mutationFn: async () =>
      (
        await api.post<{ data: GoogleCalendarSyncResult }>('/api/v1/calendar/google/sync')
      ).data,
    onSuccess: (result) => {
      invalidate();
      toast.success(
        'היומן סונכרן',
        `נשלחו ${result.pushed} · נמשכו ${result.pulled} · עודכנו ${result.updated} · נמחקו ${result.deleted}`
      );
    },
    onError: (error) => toast.error('סנכרון יומן Google נכשל', errorMessage(error)),
  });

  const disconnect = useMutation({
    mutationFn: () => api.del('/api/v1/calendar/google'),
    onSuccess: () => {
      invalidate();
      toast.success('יומן Google נותק');
    },
    onError: (error) => toast.error('ניתוק יומן Google נכשל', errorMessage(error)),
  });

  const askDisconnect = async () => {
    const ok = await confirm({
      title: 'לנתק את יומן Google?',
      description:
        'אירועים שכבר נמשכו נשארים ביומן שלנו ולא ימשיכו להתעדכן מול Google. אפשר לחבר מחדש בכל עת.',
      confirmLabel: 'ניתוק',
      tone: 'danger',
    });
    if (ok) disconnect.mutate();
  };

  if (isLoading || !status) return null;

  const busy = connect.isPending || sync.isPending || disconnect.isPending;

  return (
    <div className="card mb-6 flex flex-wrap items-center gap-3">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-forest"
        aria-hidden="true"
      >
        <IconBrandGoogle className="h-5 w-5" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">יומן Google</p>
        {status.connected ? (
          <p className="text-xs text-ink-secondary">
            מחובר{status.accountEmail ? ` לחשבון ${status.accountEmail}` : ''}
            {status.lastSyncedAt && <> · סנכרון אחרון: {formatDate(status.lastSyncedAt)}</>}
          </p>
        ) : (
          <p className="text-xs text-ink-secondary">
            {status.configured
              ? 'חברו את יומן Google כדי לסנכרן אירועים דו-כיוונית'
              : 'חיבור ליומן Google אינו מוגדר בשרת כרגע'}
          </p>
        )}
      </div>

      {status.canManage && status.configured && !status.connected && (
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={busy}
          onClick={() => connect.mutate()}
        >
          <IconLink className="h-4 w-4" />
          חיבור ליומן Google
        </button>
      )}

      {status.canManage && status.connected && (
        <>
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={busy}
            onClick={() => sync.mutate()}
          >
            {sync.isPending ? (
              <IconRefresh className="h-4 w-4 animate-spin" />
            ) : (
              <IconCloudDownload className="h-4 w-4" />
            )}
            {sync.isPending ? 'מסנכרן…' : 'סנכרן עכשיו'}
          </button>
          <button
            type="button"
            className="btn-ghost btn-sm"
            disabled={busy}
            onClick={() => void askDisconnect()}
          >
            <IconUnlink className="h-4 w-4" />
            ניתוק
          </button>
        </>
      )}
    </div>
  );
};

export default GoogleCalendarCard;
