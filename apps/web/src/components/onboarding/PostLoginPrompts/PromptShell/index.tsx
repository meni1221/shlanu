import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useScrollLock } from '../../../../hooks/useScrollLock';
import { PROMPT_TITLE_ID } from './constants';
import './style.scss';

interface PromptShellProps {
  icon: ReactNode;
  title: string;
  body: ReactNode;
  children: ReactNode;
}

/** The full-screen dialog both post-login offers share. */
const PromptShell = ({ icon, title, body, children }: PromptShellProps) => {
  useScrollLock(true);

  return createPortal(
  <div className="prompt-shell" role="dialog" aria-modal="true" aria-labelledby={PROMPT_TITLE_ID}>
    <div className="prompt-shell__card">
      <span className="prompt-shell__icon-badge">{icon}</span>
      <h2 id={PROMPT_TITLE_ID} className="prompt-shell__title">
        {title}
      </h2>
      <p className="prompt-shell__body">{body}</p>
      <div className="prompt-shell__actions">{children}</div>
    </div>
  </div>,
  document.body
  );
};

export default PromptShell;
