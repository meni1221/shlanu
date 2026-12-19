import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react';
import { ERROR_CARD_TEXT } from './constants';
import './style.scss';

interface ErrorCardProps {
  onRetry: () => void;
  retrying: boolean;
  className: string;
}

/** Shown when the status itself could not be loaded, with a way to retry. */
const ErrorCard = ({ onRetry, retrying, className }: ErrorCardProps) => (
  <div className={className}>
    <div className="google-error-card__row">
      <span className="google-error-card__mark" aria-hidden="true">
        <IconAlertTriangle className="google-error-card__mark-icon" />
      </span>
      <div className="google-error-card__titles">
        <p className="google-error-card__title">{ERROR_CARD_TEXT.title}</p>
        <p className="google-error-card__body">{ERROR_CARD_TEXT.body}</p>
      </div>
    </div>
    <button
      type="button"
      className="btn-secondary btn-sm google-error-card__retry"
      disabled={retrying}
      onClick={onRetry}
    >
      <IconRefresh
        className={`google-error-card__retry-icon${
          retrying ? ' google-error-card__retry-icon--spinning' : ''
        }`}
      />
      {retrying ? ERROR_CARD_TEXT.checking : ERROR_CARD_TEXT.retry}
    </button>
  </div>
);

export default ErrorCard;
