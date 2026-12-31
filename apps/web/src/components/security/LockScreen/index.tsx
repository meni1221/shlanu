import { useEffect, useRef, useState } from 'react';
import { IconFingerprint, IconLock } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useLogout } from '../../../hooks/useAuth';
import { useScrollLock } from '../../../hooks/useScrollLock';
import {
  PIN_LENGTH,
  isBiometricEnabled,
  requestPinReset,
  unlockWithBiometric,
  verifyPin,
} from '../../../lib/appLock';
import PinInput from '../../ui/PinInput';
import { t } from '../../../lib/i18n';

interface LockScreenProps {
  onUnlocked: () => void;
}

/**
 * The pocket lock.
 *
 * It covers the app rather than pausing it: nothing behind it is reachable,
 * and it is the only way back in without signing out.
 */
const LockScreen = ({ onUnlocked }: LockScreenProps) => {
  // The app behind the lock must not scroll while it is covered.
  useScrollLock(true);
  const logout = useLogout();
  const navigate = useNavigate();

  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const verifying = useRef(false);
  const [biometric] = useState(() => isBiometricEnabled());
  const triedBiometric = useRef(false);

  const tryBiometric = async (silent: boolean) => {
    const ok = await unlockWithBiometric();
    if (ok) {
      onUnlocked();
    } else if (!silent) {
      setError(t('הזיהוי הביומטרי לא עבר, הזינו קוד'));
    }
  };

  // Offer Face ID / fingerprint right away; the PIN stays as the fallback.
  useEffect(() => {
    if (!biometric || triedBiometric.current) return;
    triedBiometric.current = true;
    void tryBiometric(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biometric]);

  const changePin = (next: string) => {
    if (busy) return;
    setPin(next.slice(0, PIN_LENGTH));
    if (error) setError('');
  };

  useEffect(() => {
    if (pin.length !== PIN_LENGTH || verifying.current) return;

    let cancelled = false;
    verifying.current = true;
    setBusy(true);

    void verifyPin(pin).then((ok) => {
      if (cancelled) return;
      verifying.current = false;
      setBusy(false);
      if (ok) {
        onUnlocked();
        return;
      }
      setPin('');
      setError(t(t('קוד שגוי, נסו שוב')));
    });

    return () => {
      cancelled = true;
      verifying.current = false;
    };
  }, [pin, onUnlocked]);

  const signOut = async () => {
    // The old PIN is cleared only after signing back in with the full
    // account credentials, so this tap alone never removes the lock.
    requestPinReset();
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex h-[100dvh] overflow-y-auto overscroll-contain bg-canvas px-6 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-title"
    >
      <div className="m-auto flex flex-col items-center gap-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-light text-forest-text">
          <IconLock className="h-6 w-6" />
        </span>

        <div className="text-center">
          <h1 id="lock-title" className="text-lg font-semibold text-ink">
            {t(t('שלנו נעול'))}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t(t('הקוד מונע לחיצות בטעות. הזינו'))} {PIN_LENGTH} {t(t('ספרות.'))}
          </p>
        </div>

        <PinInput
          length={PIN_LENGTH}
          value={pin}
          onChange={changePin}
          error={error}
          disabled={busy}
        />

        {biometric && (
          <button
            type="button"
            onClick={() => void tryBiometric(false)}
            className="btn-primary btn-sm"
          >
            <IconFingerprint className="h-4 w-4" />
            {t('פתיחה עם זיהוי ביומטרי')}
          </button>
        )}

        <div className="text-center">
          <button type="button" onClick={signOut} className="btn-ghost btn-sm">
            {t('שכחתי את הקוד — התנתקות')}
          </button>
          <p className="mx-auto mt-1 max-w-xs text-xs text-ink-secondary">
            {t('אחרי התחברות מחדש עם סיסמת החשבון, הקוד הישן יבוטל ותוכלו להגדיר קוד חדש בהגדרות.')}
          </p>
        </div>
      </div>
    </div>
  );
};

export default LockScreen;
