import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import type { GoogleCalendarStatus, GoogleCalendarSyncResult } from '../../lib/types';
import type { ConnectionState } from './StatusPill';
import { GOOGLE_CALENDAR_CARD_TEXT, GOOGLE_CALENDAR_STATUS_KEY } from './constants';

/**
 * The Google Calendar connection's state and actions: the status query and
 * the connect/sync/disconnect mutations, each with its toast. The card
 * component only chooses which section to show.
 */
export const useGoogleCalendarCard = () => {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const {
    data: status,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: GOOGLE_CALENDAR_STATUS_KEY,
    queryFn: async () =>
      (await api.get<{ data: GoogleCalendarStatus }>('/api/v1/calendar/google/status')).data,
  });

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: GOOGLE_CALENDAR_STATUS_KEY });
    void client.invalidateQueries({ queryKey: ['calendar'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const connect = useMutation({
    mutationFn: async () =>
      (await api.get<{ data: { url: string } }>('/api/v1/calendar/google/connect')).data.url,
    onSuccess: (url) => {
      window.location.assign(url);
    },
    onError: (error) => toast.error(GOOGLE_CALENDAR_CARD_TEXT.connectFailed, errorMessage(error)),
  });

  const sync = useMutation({
    mutationFn: async () =>
      (await api.post<{ data: GoogleCalendarSyncResult }>('/api/v1/calendar/google/sync')).data,
    onSuccess: (result) => {
      invalidate();
      toast.success(
        GOOGLE_CALENDAR_CARD_TEXT.synced,
        GOOGLE_CALENDAR_CARD_TEXT.syncSummary(
          result.pushed,
          result.pulled,
          result.updated,
          result.deleted,
        ),
      );
    },
    onError: (error) => toast.error(GOOGLE_CALENDAR_CARD_TEXT.syncFailed, errorMessage(error)),
  });

  const disconnect = useMutation({
    mutationFn: () => api.del('/api/v1/calendar/google'),
    onSuccess: () => {
      invalidate();
      toast.success(GOOGLE_CALENDAR_CARD_TEXT.disconnected);
    },
    onError: (error) =>
      toast.error(GOOGLE_CALENDAR_CARD_TEXT.disconnectFailed, errorMessage(error)),
  });

  const askDisconnect = async () => {
    const ok = await confirm({
      title: GOOGLE_CALENDAR_CARD_TEXT.disconnectTitle,
      description: GOOGLE_CALENDAR_CARD_TEXT.disconnectDescription,
      confirmLabel: GOOGLE_CALENDAR_CARD_TEXT.disconnectLabel,
      tone: 'danger',
    });
    if (ok) disconnect.mutate();
  };

  const busy = connect.isPending || sync.isPending || disconnect.isPending;
  const state: ConnectionState = !status?.configured
    ? 'unavailable'
    : sync.isPending
      ? 'syncing'
      : status.connected
        ? 'connected'
        : 'disconnected';

  return {
    status,
    isLoading,
    isError,
    isFetching,
    refetch,
    connect,
    sync,
    disconnect,
    askDisconnect,
    busy,
    state,
  };
};
