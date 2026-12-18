import { useEffect, useRef, useState } from 'react';
import { IconLock } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useLogout } from '../../../hooks/useAuth';
import { PIN_LENGTH, verifyPin } from '../../../lib/appLock';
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
  const logout = useLogout();
  const navigate = useNavigate();

  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const verifying = useRef(false);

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
      setError(t('קוד שגוי, נסו שוב'));
    });

    return () => {
      cancelled = true;
      verifying.current = false;
    };
  }, [pin, onUnlocked]);

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-canvas px-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-title"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-light text-forest">
        <IconLock className="h-6 w-6" />
      </span>

      <div className="text-center">
        <h1 id="lock-title" className="text-lg font-semibold text-ink">
          {t('שלנו נעול')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {t('הקוד מונע לחיצות בטעות. הזינו')} {PIN_LENGTH} {t('ספרות.')}
        </p>
      </div>

      <PinInput
        length={PIN_LENGTH}
        value={pin}
        onChange={changePin}
        error={error}
        disabled={busy}
      />

      <button type="button" onClick={signOut} className="btn-ghost btn-sm">
        {t('שכחתי את הקוד — התנתקות')}
      </button>
    </div>
  );
};

export default LockScreen;
