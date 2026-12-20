import { IconBrandGoogle } from '@tabler/icons-react';
import StatusPill, { type ConnectionState } from '../StatusPill';
import { CARD_HEADER_TEXT } from './constants';
import './style.scss';

/** Card header shared by every state: Google mark, title and the status pill. */
const CardHeader = ({ state, connected }: { state: ConnectionState; connected: boolean }) => (
  <div className="google-card-header">
    <span
      className={`google-card-header__mark google-card-header__mark--${
        connected ? 'connected' : 'disconnected'
      }`}
      aria-hidden="true"
    >
      <IconBrandGoogle className="google-card-header__mark-icon" />
    </span>
    <div className="google-card-header__titles">
      <p className="google-card-header__title">{CARD_HEADER_TEXT.title}</p>
      <p className="google-card-header__subtitle">{CARD_HEADER_TEXT.subtitle}</p>
    </div>
    <StatusPill state={state} />
  </div>
);

export default CardHeader;
