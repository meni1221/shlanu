import { useEffect, useRef } from 'react';
import { IconCheck } from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

interface PinInputProps {
  /** How many digits the code has. */
  length: number;
  /** Current digits, without masking. */
  value: string;
  /** Called with the next value as the user types or deletes. */
  onChange: (next: string) => void;
  /** Optional message under the dots. */
  error?: string;
  /** A short caption above the dots, e.g. "הקוד החדש". */
  label?: string;
  disabled?: boolean;
  /** Shows a confirm button instead of submitting on the last digit. */
  showConfirm?: boolean;
  onConfirm?: () => void;
}

/**
 * PIN entry through the device's own numeric keyboard, shared by the lock
 * screen and the PIN setup. The dots are only an indicator: a real input
 * with inputMode="numeric" sits over them, so phones open their number pad
 * and physical keyboards type straight in. Tapping the dots refocuses it.
 */
const PinInput = ({
  length,
  value,
  onChange,
  error,
  label,
  disabled = false,
  showConfirm = false,
  onConfirm,
}: PinInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus on mount so the device keyboard opens right away. iOS only honors
  // this inside a user gesture, so the tap target below covers that case.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const change = (next: string) => {
    if (disabled) return;
    onChange(next.replace(/\D/g, '').slice(0, length));
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {label && <p className="text-sm font-medium text-ink">{label}</p>}

      <div className="relative">
        <div className="flex gap-3 px-2 py-2" aria-hidden="true">
          {Array.from({ length }, (_, index) => (
            <span
              key={index}
              className={`h-3 w-3 rounded-full transition-colors ${
                index < value.length ? 'bg-forest' : 'bg-border'
              }`}
            />
          ))}
        </div>

        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          enterKeyHint={showConfirm ? 'done' : 'go'}
          aria-label={label ?? t('קוד של {0} ספרות', [length])}
          value={value}
          disabled={disabled}
          onChange={(event) => change(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && showConfirm && onConfirm) {
              event.preventDefault();
              onConfirm();
            }
          }}
          // Transparent overlay: the dots show the progress, the input
          // catches the taps and the typing. 16px stops iOS zooming in.
          className="absolute inset-0 h-full w-full cursor-pointer bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
        />
      </div>

      <p className="min-h-5 text-sm text-error" role="alert">
        {error}
      </p>

      {showConfirm && (
        <button
          type="button"
          className="btn-primary btn-sm"
          disabled={disabled || value.length !== length}
          onClick={onConfirm}
        >
          <IconCheck className="h-4 w-4" />
          {t('אישור')}
        </button>
      )}
    </div>
  );
};

export default PinInput;
