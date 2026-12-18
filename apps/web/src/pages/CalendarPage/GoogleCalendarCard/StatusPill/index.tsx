export type ConnectionState = 'connected' | 'syncing' | 'disconnected' | 'unavailable';

const PILL_STYLES: Record<ConnectionState, { className: string; dotClassName: string; label: string }> = {
  connected: {
    className: 'badge-success',
    dotClassName: 'bg-success',
    label: 'מחובר',
  },
  syncing: {
    className: 'badge-warning',
    dotClassName: 'bg-warning animate-pulse',
    label: 'מסנכרן…',
  },
  disconnected: {
    className: 'badge-neutral',
    dotClassName: 'bg-ink-secondary',
    label: 'לא מחובר',
  },
  unavailable: {
    className: 'badge-neutral',
    dotClassName: 'bg-ink-secondary',
    label: 'לא זמין',
  },
};

/** Small status pill with a colored dot, so the connection state reads at a glance. */
const StatusPill = ({ state }: { state: ConnectionState }) => {
  const { className, dotClassName, label } = PILL_STYLES[state];

  return (
    <span className={`${className} shrink-0 gap-1.5`} role="status">
      <span className={`h-1.5 w-1.5 rounded-full ${dotClassName}`} aria-hidden="true" />
      {label}
    </span>
  );
};

export default StatusPill;
