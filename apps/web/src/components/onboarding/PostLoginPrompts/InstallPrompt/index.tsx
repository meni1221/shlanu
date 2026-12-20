import { IconDeviceMobilePlus, IconShare } from '@tabler/icons-react';
import PromptShell from '../PromptShell';
import { INSTALL_PROMPT_TEXT } from './constants';
import './style.scss';

interface InstallPromptProps {
  /** True when the browser offered a real install button (not iOS Safari). */
  canInstall: boolean;
  busy: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}

/**
 * The add-to-home-screen offer. iOS gets the two-step Safari instructions
 * instead of an install button.
 */
const InstallPrompt = ({ canInstall, busy, onInstall, onDismiss }: InstallPromptProps) => (
  <PromptShell
    icon={<IconDeviceMobilePlus className="install-prompt__hero-icon" />}
    title={INSTALL_PROMPT_TEXT.title}
    body={
      canInstall ? (
        INSTALL_PROMPT_TEXT.bodyWithButton
      ) : (
        <>
          {INSTALL_PROMPT_TEXT.iosBodyStart}{' '}
          <IconShare
            className="install-prompt__share-icon"
            aria-label={INSTALL_PROMPT_TEXT.iosShareLabel}
          />{' '}
          {INSTALL_PROMPT_TEXT.iosBodyEnd}
        </>
      )
    }
  >
    {canInstall && (
      <button
        type="button"
        className="btn-primary install-prompt__button"
        onClick={onInstall}
        disabled={busy}
      >
        <IconDeviceMobilePlus className="install-prompt__button-icon" />
        {INSTALL_PROMPT_TEXT.install}
      </button>
    )}
    <button
      type="button"
      className="btn-ghost install-prompt__button"
      onClick={onDismiss}
      disabled={busy}
    >
      {canInstall ? INSTALL_PROMPT_TEXT.notNow : INSTALL_PROMPT_TEXT.understood}
    </button>
  </PromptShell>
);

export default InstallPrompt;
