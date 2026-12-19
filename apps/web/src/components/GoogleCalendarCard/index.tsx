import { IconClock, IconCloudOff } from '@tabler/icons-react';
import CardHeader from './CardHeader';
import LoadingCard from './LoadingCard';
import ErrorCard from './ErrorCard';
import DisconnectedSection from './DisconnectedSection';
import ConnectedSection from './ConnectedSection';
import { useGoogleCalendarCard } from './useGoogleCalendarCard';
import { GOOGLE_CALENDAR_CARD_TEXT } from './constants';
import './style.scss';

/**
 * The Google Calendar connection card.
 *
 * Only the family owner can connect, sync or disconnect; everyone else sees
 * the current status so it is clear where the pulled events come from.
 *
 * Once connected the sync runs on its own every quarter hour, so on the
 * calendar page the card disappears and only a small "updates every
 * 15 minutes" caption stays; managing the connection (account, sync now,
 * disconnect) lives in settings. The full card stays for the
 * not-connected state, where connecting needs the attention.
 *
 * State and mutations live in useGoogleCalendarCard; each section is a
 * component in its own folder here, with its strings in constants.ts and
 * its styling in style.scss next to it.
 */
const GoogleCalendarCard = ({ placement = 'calendar' }: { placement?: 'calendar' | 'settings' }) => {
  const {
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
  } = useGoogleCalendarCard();

  const cardClassName =
    placement === 'settings' ? 'card' : 'card google-calendar-card--calendar';

  if (isLoading) {
    return placement === 'settings' ? <LoadingCard className={cardClassName} /> : null;
  }
  if (isError || !status) {
    return (
      <ErrorCard onRetry={() => void refetch()} retrying={isFetching} className={cardClassName} />
    );
  }

  if (status.connected && placement === 'calendar') {
    return (
      <p className="google-calendar-card__caption">
        <IconClock className="google-calendar-card__caption-icon" aria-hidden="true" />
        {GOOGLE_CALENDAR_CARD_TEXT.updatesCaption}
      </p>
    );
  }

  return (
    <section className={cardClassName} aria-label={GOOGLE_CALENDAR_CARD_TEXT.ariaLabel}>
      <CardHeader state={state} connected={status.connected} />

      {!status.configured && (
        <p className="google-calendar-card__note">
          <IconCloudOff className="google-calendar-card__note-icon" aria-hidden="true" />
          {GOOGLE_CALENDAR_CARD_TEXT.notConfigured}
        </p>
      )}

      {status.configured && !status.connected && (
        <DisconnectedSection
          canManage={status.canManage}
          busy={busy}
          connecting={connect.isPending}
          onConnect={() => connect.mutate()}
        />
      )}

      {status.connected && (
        <ConnectedSection
          status={status}
          busy={busy}
          syncing={sync.isPending}
          disconnecting={disconnect.isPending}
          onSync={() => sync.mutate()}
          onDisconnect={() => void askDisconnect()}
        />
      )}
    </section>
  );
};

export default GoogleCalendarCard;
