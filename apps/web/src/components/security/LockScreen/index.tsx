import { useState } from 'react';
import { IconBackspace, IconLock } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useLogout } from '../../../hooks/useAuth';
import { PIN_LENGTH, verifyPin } from '../../../lib/appLock';

interface LockScreenProps {
  onUnlocked: () => void;
}

/** The keypad, left to right and top to bottom, in the order a phone shows it. */
const KEYS: Array<{ value: string; label?: string }> = [
  { value: '1' },
  { value: '2' },
  { value: '3' },
  { value: '4' },
  { value: '5' },
  { value: '6' },
  { value: '7' },
  { value: '8' },
  { value: '9' },
  { value: 'clear', label: 'ניקוי' },
  { value: '0' },
  { value: 'back', label: 'מחיקה' },
];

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

  const submit = async (candidate: string) => {
    setBusy(true);

    const ok = await verifyPin(candidate);
    setBusy(false);

    if (ok) {
      onUnlocked();
      return;
    }

    setPin('');
    setError('קוד שגוי, נסו שוב');
  };

  const press = (key: string) => {
    if (busy) return;

    if (key === 'clear') {
      setPin('');
      setError('');
      return;
    }

    if (key === 'back') {
      setPin((current) => current.slice(0, -1));
      setError('');
      return;
    }

    if (pin.length >= PIN_LENGTH) return;

    const next = pin + key;
    setPin(next);

    if (next.length === PIN_LENGTH) void submit(next);
  };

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
          שלנו נעול
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          הקוד מונע לחיצות בטעות. הזינו {PIN_LENGTH} ספרות כדי להמשיך.
        </p>
      </div>

      <div className="flex gap-3" aria-label={`${pin.length} מתוך ${PIN_LENGTH} ספרות`}>
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <span
            key={index}
            className={`h-3 w-3 rounded-full transition-colors ${
              index < pin.length ? 'bg-forest' : 'bg-border'
            }`}
          />
        ))}
      </div>

      <p className="min-h-5 text-sm text-error" role="alert">
        {error}
      </p>

      <div className="grid w-full max-w-[260px] grid-cols-3 gap-3">
        {KEYS.map((key) => (
          <button
            key={key.value}
            type="button"
            disabled={busy}
            onClick={() => press(key.value)}
            aria-label={key.label ?? key.value}
            className="flex h-14 items-center justify-center rounded-12 border border-border bg-surface text-xl font-medium text-ink transition-colors hover:bg-cream disabled:opacity-50"
          >
            {key.value === 'back' ? (
              <IconBackspace className="h-5 w-5" />
            ) : key.value === 'clear' ? (
              <span className="text-xs text-ink-secondary">{key.label}</span>
            ) : (
              key.value
            )}
          </button>
        ))}
      </div>

      <button type="button" onClick={signOut} className="btn-ghost btn-sm">
        שכחתי את הקוד — התנתקות
      </button>
    </div>
  );
};

export default LockScreen;
