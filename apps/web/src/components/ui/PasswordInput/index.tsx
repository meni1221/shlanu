import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * A password field with an eye toggle, so people can check what they typed
 * instead of guessing — on sign-up especially, where a typo locks them out
 * of the account they just created. Every password field in the app uses
 * this one component, so the behaviour (and its accessibility) stays the
 * same everywhere: hidden by default, a real button that never submits,
 * and a 44px touch target at the inline end of the field, which keeps it
 * clear of the text in both Hebrew RTL and English LTR.
 */
const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className = '', ...props }, ref) => {
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative">
        <input
          {...props}
          ref={ref}
          type={visible ? 'text' : 'password'}
          className={`${className} pe-11`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? t('הסתר סיסמה') : t('הצג סיסמה')}
          aria-pressed={visible}
          className="absolute end-0 top-0 flex h-full w-11 items-center justify-center text-ink-secondary transition-colors hover:text-ink"
        >
          {visible ? (
            <IconEyeOff className="h-5 w-5" aria-hidden="true" />
          ) : (
            <IconEye className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  },
);

PasswordInput.displayName = 'PasswordInput';

export default PasswordInput;
