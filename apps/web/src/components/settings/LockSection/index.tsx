import { useState } from 'react';
import { IconLock } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import SwitchRow from '../../ui/Switch';
import Modal from '../../ui/Modal';
import { useConfirm } from '../../../hooks/useConfirm';
import { useToast } from '../../../hooks/useToast';
import { PIN_LENGTH, clearLock, isLockEnabled, isValidPin, setPin } from '../../../lib/appLock';

/**
 * Turning the pocket lock on or off.
 *
 * The PIN lives on this device only, which is why the copy says so and why
 * changing it asks for nothing from the server. It keeps an unlocked phone from
 * opening a task by itself; it is not a second password.
 */
const LockSection = () => {
  const toast = useToast();
  const confirm = useConfirm();

  const [enabled, setEnabled] = useState(() => isLockEnabled());
  const [open, setOpen] = useState(false);
  const [pin, setPinValue] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const openForm = () => {
    setPinValue('');
    setRepeat('');
    setError('');
    setOpen(true);
  };

  const save = async () => {
    if (!isValidPin(pin)) {
      setError(`הקוד חייב להיות ${PIN_LENGTH} ספרות`);
      return;
    }

    if (pin !== repeat) {
      setError('הקוד לא זהה בשתי השורות');
      return;
    }

    setBusy(true);
    const saved = await setPin(pin);
    setBusy(false);

    if (!saved) {
      setError('לא הצלחנו לשמור את הקוד במכשיר הזה');
      return;
    }

    setEnabled(true);
    setOpen(false);
    toast.success('הנעילה הופעלה במכשיר הזה');
  };

  const disable = async () => {
    const ok = await confirm({
      title: 'לבטל את הנעילה?',
      description: 'האפליקציה תיפתח בלי קוד במכשיר הזה.',
      confirmLabel: 'ביטול נעילה',
      tone: 'danger',
    });

    if (!ok) return;

    clearLock();
    setEnabled(false);
    toast.success('הנעילה בוטלה');
  };

  return (
    <SectionCard
      title="נעילת מסך"
      description="מונע פתיחה של משימות ולחיצות בטעות כשהטלפון בכיס"
      icon={IconLock}
    >
      <div className="space-y-3">
        <SwitchRow
          label="לדרוש קוד בכניסה"
          checked={enabled}
          onChange={(next) => (next ? openForm() : void disable())}
          description={`${PIN_LENGTH} ספרות, במכשיר הזה בלבד`}
        />

        {enabled && (
          <button type="button" className="btn-ghost btn-sm" onClick={openForm}>
            שינוי הקוד
          </button>
        )}

        <p className="text-xs text-ink-secondary">
          הקוד נשמר במכשיר כגיבוב (hash) ואינו נשלח לשרת. הוא מגן על המכשיר הזה בלבד.
        </p>
      </div>

      <Modal
        open={open}
        title={enabled ? 'שינוי קוד הנעילה' : 'בחירת קוד נעילה'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn-primary btn-sm" onClick={save} disabled={busy}>
              שמירה
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>
              ביטול
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-sm text-ink" htmlFor="lock-pin">
            קוד בן {PIN_LENGTH} ספרות
          </label>
          <input
            id="lock-pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={PIN_LENGTH}
            value={pin}
            onChange={(event) => setPinValue(event.target.value.replace(/\D/g, ''))}
            className="input text-center tracking-[0.5em]"
            dir="ltr"
          />

          <label className="block text-sm text-ink" htmlFor="lock-pin-repeat">
            שוב, לאימות
          </label>
          <input
            id="lock-pin-repeat"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={PIN_LENGTH}
            value={repeat}
            onChange={(event) => setRepeat(event.target.value.replace(/\D/g, ''))}
            className="input text-center tracking-[0.5em]"
            dir="ltr"
          />

          {error && (
            <p className="text-sm text-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </Modal>
    </SectionCard>
  );
};

export default LockSection;
