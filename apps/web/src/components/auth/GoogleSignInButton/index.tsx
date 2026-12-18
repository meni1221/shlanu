import { useEffect, useRef, useState } from 'react';
import { loadGoogleIdentity } from '../../../lib/google';
import { t } from '../../../lib/i18n';

interface GoogleSignInButtonProps {
  clientId: string;
  /** Receives the Google credential; the page exchanges it for a session. */
  onCredential: (credential: string) => Promise<void>;
}

/**
 * The official Google button.
 *
 * Google renders it inside an iframe it controls, so it keeps its own look —
 * an imitation would break both the branding rules and the user's trust. The
 * component only decides where it sits and what happens after a click.
 */
const GoogleSignInButton = ({ clientId, onCredential }: GoogleSignInButtonProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const credentialHandler = useRef(onCredential);
  credentialHandler.current = onCredential;

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      try {
        await loadGoogleIdentity();
        const container = containerRef.current;
        if (cancelled || !container || !window.google) {
          return;
        }

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            setBusy(true);
            void credentialHandler
              .current(response.credential)
              .catch(() => undefined)
              .finally(() => {
                if (!cancelled) {
                  setBusy(false);
                }
              });
          },
        });

        window.google.accounts.id.renderButton(container, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          locale: 'he',
          width: Math.min(Math.max(container.clientWidth, 240), 400),
        });
      } catch {
        // A blocked script must not take the password form down with it.
        if (!cancelled) {
          setFailed(true);
        }
      }
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (failed) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="flex justify-center" aria-busy={busy} />
      {busy && <p className="text-center text-xs text-ink-secondary">{t('מתחבר עם Google...')}</p>}
    </div>
  );
};

export default GoogleSignInButton;
