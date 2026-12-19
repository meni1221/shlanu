import { LOADING_CARD_TEXT } from './constants';
import './style.scss';

/** Placeholder while the connection status loads, so the page does not jump. */
const LoadingCard = ({ className }: { className: string }) => (
  <div className={className} aria-busy="true">
    <span className="sr-only" role="status">
      {LOADING_CARD_TEXT.status}
    </span>
    <div className="google-loading-card__row" aria-hidden="true">
      <span className="google-loading-card__mark" />
      <span className="google-loading-card__lines">
        <span className="google-loading-card__line-title" />
        <span className="google-loading-card__line-subtitle" />
      </span>
      <span className="google-loading-card__pill" />
    </div>
  </div>
);

export default LoadingCard;
