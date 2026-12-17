import { useCallback, useEffect } from 'react';
import { IconBackspace, IconCheck } from '@tabler/icons-react';

interface PinKeypadProps {
  /** How many digits the code has. */
  length: number;
  /** Current digits, without masking. */
  value: string;
  /** Called with the next value after a digit, backspace or clear. */
  onChange: (next: string) => void;
  /** Optional message under the dots. */
  error?: string;
  /** A short caption above the dots, e.g. "הקוד החדש". */
  label?: string;
  disabled?: boolean;
  /** Shows a confirm key instead of submitting on the last digit. */
  showConfirm?: boolean;
  onConfirm?: () => void;
}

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
 * The on-screen numeric keypad shared by the lock screen and the PIN setup.
 * Physical keyboards type straight into it too: digits add, Backspace removes
 * and Escape clears.
 */
const PinKeypad = ({
  length,
  value,
  onChange,
  error,
  label,
  disabled = false,
  showConfirm = false,
  onConfirm,
}: PinKeypadProps) => {
  const press = useCallback(
    (key: string) => {
      if (disabled) return;

      if (key === 'clear') {
        onChange('');
        return;
      }
      if (key === 'back') {
        onChange(value.slice(0, -1));
        return;
      }
      if (value.length >= length) return;
      onChange(value + key);
    },
    [disabled, length, onChange, value]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (disabled || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        press(event.key);
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        onChange(value.slice(0, -1));
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        onChange('');
        return;
      }
      if (event.key === 'Enter' && showConfirm && onConfirm) {
        event.preventDefault();
        onConfirm();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, onChange, onConfirm, press, showConfirm, value]);

  return (
    <div className="flex flex-col items-center gap-4">
      {label && <p className="text-sm font-medium text-ink">{label}</p>}

      <div
        className="flex gap-3"
        role="status"
        aria-live="polite"
        aria-label={`${value.length} מתוך ${length} ספרות`}
      >
        {Array.from({ length }, (_, index) => (
          <span
            key={index}
            className={`h-3 w-3 rounded-full transition-colors ${
              index < value.length ? 'bg-forest' : 'bg-border'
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
            disabled={disabled}
            onClick={() => press(key.value)}
            aria-label={key.label ?? key.value}
            className="flex h-14 items-center justify-center rounded-12 border border-border bg-surface text-xl font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest disabled:opacity-50"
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

      {showConfirm && (
        <button
          type="button"
          className="btn-primary btn-sm"
          disabled={disabled || value.length !== length}
          onClick={onConfirm}
        >
          <IconCheck className="h-4 w-4" />
          אישור
        </button>
      )}
    </div>
  );
};

export default PinKeypad;
