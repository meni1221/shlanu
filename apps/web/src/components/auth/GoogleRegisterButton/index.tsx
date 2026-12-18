import { useState } from 'react';
import { IconBrandGoogle } from '@tabler/icons-react';
import { loadGoogleIdentity } from '../../../lib/google';
import { t } from '../../../lib/i18n';

interface GoogleRegisterButtonProps {
  clientId: string;
  /** Receives the one-time authorization code; the page exchanges it via the API. */
  onCode: (code: string) => Promise<void>;
  onError: (message: string) => void;
}

/**
 * Sign-up with Google through the authorization-code flow, so the same
 * consent screen can also grant the calendar scope and the family starts
 * synced. The calendar permission is optional on that screen: declining it
 * still creates the account. Plain sign-in keeps the ID-token button and
 * asks for nothing extra.
 */
const GoogleRegisterButton = ({ clientId, onCode, onError }: GoogleRegisterButtonProps) => {
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      await loadGoogleIdentity();
      if (!window.google) {
        throw new Error('Google script unavailable');
      }
      const client = window.google.accounts.oauth2.initCodeClient({
        client_id: clientId,
        scope: 'openid email https://www.googleapis.com/auth/calendar.events',
        ux_mode: 'popup',
        include_granted_scopes: true,
        callback: (response) => {
          void onCode(response.code).finally(() => setBusy(false));
        },
        error_callback: () => {
          setBusy(false);
          onError(t('ההרשמה עם Google בוטלה. אפשר להירשם עם אימייל וסיסמה, או לנסות שוב.'));
        },
      });
      client.requestCode();
    } catch {
      setBusy(false);
      onError(t('לא הצלחנו לטעון את ההרשמה עם Google. אפשר להירשם עם אימייל וסיסמה.'));
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy}
        className="btn-secondary w-full"
        aria-busy={busy}
      >
        <IconBrandGoogle className="h-5 w-5" />
        {busy ? t('מתחבר עם Google...') : t('הרשמה עם Google')}
      </button>
      <p className="text-center text-xs leading-relaxed text-ink-secondary">
        {t(
          'בהרשמה עם Google נבקש גם הרשאה לסנכרן את היומן שלכם, כדי שהאירועים יופיעו כאן\n        מההתחלה. אפשר לסרב להרשאת היומן ועדיין להירשם.',
        )}
      </p>
    </div>
  );
};

export default GoogleRegisterButton;
