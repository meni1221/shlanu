import { STATUS_PILL_LABELS, type ConnectionState } from './constants';
import './style.scss';

export type { ConnectionState };

const BADGE_CLASS: Record<ConnectionState, string> = {
  connected: 'badge-success',
  syncing: 'badge-warning',
  disconnected: 'badge-neutral',
  unavailable: 'badge-neutral',
};

/** Small status pill with a colored dot, so the connection state reads at a glance. */
const StatusPill = ({ state }: { state: ConnectionState }) => (
  <span className={`${BADGE_CLASS[state]} status-pill`} role="status">
    <span className={`status-pill__dot status-pill__dot--${state}`} aria-hidden="true" />
    {STATUS_PILL_LABELS[state]}
  </span>
);

export default StatusPill;
