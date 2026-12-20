import { IconInfoCircle, IconLink, IconRefresh } from '@tabler/icons-react';
import SyncWarning from '../SyncWarning';
import { DISCONNECTED_SECTION_TEXT, SYNC_BENEFITS } from './constants';
import './style.scss';

interface DisconnectedSectionProps {
  canManage: boolean;
  busy: boolean;
  connecting: boolean;
  onConnect: () => void;
}

/** The not-connected state: the warning, what sync does, and the connect button. */
const DisconnectedSection = ({
  canManage,
  busy,
  connecting,
  onConnect,
}: DisconnectedSectionProps) => (
  <>
    <SyncWarning />

    <ul className="google-disconnected__benefits">
      {SYNC_BENEFITS.map(({ icon: Icon, text }) => (
        <li key={text} className="google-disconnected__benefit">
          <Icon className="google-disconnected__benefit-icon" aria-hidden="true" />
          {text}
        </li>
      ))}
    </ul>

    {canManage ? (
      <button
        type="button"
        className="btn-primary google-disconnected__connect"
        disabled={busy}
        onClick={onConnect}
      >
        {connecting ? (
          <IconRefresh className="google-disconnected__icon google-disconnected__icon--spinning" />
        ) : (
          <IconLink className="google-disconnected__icon" />
        )}
        {connecting ? DISCONNECTED_SECTION_TEXT.connecting : DISCONNECTED_SECTION_TEXT.connect}
      </button>
    ) : (
      <p className="google-disconnected__note">
        <IconInfoCircle className="google-disconnected__note-icon" aria-hidden="true" />
        {DISCONNECTED_SECTION_TEXT.ownerOnly}
      </p>
    )}
  </>
);

export default DisconnectedSection;
