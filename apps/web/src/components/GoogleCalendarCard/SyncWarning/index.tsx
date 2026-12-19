import { IconAlertTriangle } from '@tabler/icons-react';
import { SYNC_WARNING_TEXT } from './constants';
import './style.scss';

/**
 * The warning shown before connecting, in plain words: the sync covers the
 * account's primary calendar as a whole, so everything in it — personal
 * events included — becomes visible to the whole family, and deleting a
 * synced event deletes it in Google too.
 */
const SyncWarning = () => (
  <div className="sync-warning" role="note">
    <IconAlertTriangle className="sync-warning__icon" aria-hidden="true" />
    <p>{SYNC_WARNING_TEXT.body}</p>
  </div>
);

export default SyncWarning;
