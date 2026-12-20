import { IconClock, IconInfoCircle, IconRefresh, IconUnlink } from '@tabler/icons-react';
import { formatDateTime } from '../../../lib/format';
import type { GoogleCalendarStatus } from '../../../lib/types';
import { CONNECTED_SECTION_TEXT } from './constants';
import './style.scss';

interface ConnectedSectionProps {
  status: GoogleCalendarStatus;
  busy: boolean;
  syncing: boolean;
  disconnecting: boolean;
  onSync: () => void;
  onDisconnect: () => void;
}

/** The connected state: account, last sync, and the sync/disconnect actions. */
const ConnectedSection = ({
  status,
  busy,
  syncing,
  disconnecting,
  onSync,
  onDisconnect,
}: ConnectedSectionProps) => {
  const lastSyncText = syncing
    ? CONNECTED_SECTION_TEXT.syncingNow
    : status.lastSyncedAt
      ? CONNECTED_SECTION_TEXT.lastSync(formatDateTime(status.lastSyncedAt))
      : CONNECTED_SECTION_TEXT.neverSynced;

  return (
    <>
      <div className="google-connected__details" aria-live="polite">
        <p>
          {CONNECTED_SECTION_TEXT.connected}
          {status.accountEmail && (
            <>
              {CONNECTED_SECTION_TEXT.toAccount}
              <span dir="ltr" className="google-connected__account">
                {status.accountEmail}
              </span>
            </>
          )}
        </p>
        <p className="google-connected__last-sync">
          <IconClock className="google-connected__clock-icon" aria-hidden="true" />
          {lastSyncText}
        </p>
        <p className="google-connected__note-text">{CONNECTED_SECTION_TEXT.autoSyncNote}</p>
      </div>

      {status.canManage ? (
        <div className="google-connected__actions">
          <button
            type="button"
            className="btn-primary google-connected__sync"
            disabled={busy}
            onClick={onSync}
          >
            <IconRefresh
              className={`google-connected__icon${syncing ? ' google-connected__icon--spinning' : ''}`}
            />
            {syncing ? CONNECTED_SECTION_TEXT.syncing : CONNECTED_SECTION_TEXT.syncNow}
          </button>
          <button
            type="button"
            className="btn-ghost google-connected__disconnect"
            disabled={busy}
            onClick={onDisconnect}
          >
            <IconUnlink className="google-connected__icon" />
            {disconnecting
              ? CONNECTED_SECTION_TEXT.disconnecting
              : CONNECTED_SECTION_TEXT.disconnect}
          </button>
        </div>
      ) : (
        <p className="google-connected__note">
          <IconInfoCircle className="google-connected__note-icon" aria-hidden="true" />
          {CONNECTED_SECTION_TEXT.ownerOnly}
        </p>
      )}
    </>
  );
};

export default ConnectedSection;
