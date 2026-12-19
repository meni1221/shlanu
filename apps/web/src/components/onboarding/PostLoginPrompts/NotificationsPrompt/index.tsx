import { IconBellRinging } from '@tabler/icons-react';
import PromptShell from '../PromptShell';
import { NOTIFICATIONS_PROMPT_TEXT } from './constants';
import './style.scss';

interface NotificationsPromptProps {
  busy: boolean;
  onEnable: () => void;
  onDismiss: () => void;
}

/** The turn-notifications-on offer. */
const NotificationsPrompt = ({ busy, onEnable, onDismiss }: NotificationsPromptProps) => (
  <PromptShell
    icon={<IconBellRinging className="notifications-prompt__hero-icon" />}
    title={NOTIFICATIONS_PROMPT_TEXT.title}
    body={NOTIFICATIONS_PROMPT_TEXT.body}
  >
    <button
      type="button"
      className="btn-primary notifications-prompt__button"
      onClick={onEnable}
      disabled={busy}
    >
      <IconBellRinging className="notifications-prompt__button-icon" />
      {NOTIFICATIONS_PROMPT_TEXT.enable}
    </button>
    <button
      type="button"
      className="btn-ghost notifications-prompt__button"
      onClick={onDismiss}
      disabled={busy}
    >
      {NOTIFICATIONS_PROMPT_TEXT.notNow}
    </button>
  </PromptShell>
);

export default NotificationsPrompt;
