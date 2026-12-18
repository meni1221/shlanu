import { useEffect, useRef, useState } from 'react';
import { IconLock } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import SwitchRow from '../../ui/Switch';
import Modal from '../../ui/Modal';
import PinInput from '../../ui/PinInput';
import { useConfirm } from '../../../hooks/useConfirm';
import { useToast } from '../../../hooks/useToast';
import {
  PIN_LENGTH,
  clearLock,
  disableBiometric,
  enableBiometric,
  isBiometricEnabled,
  isBiometricSupported,
  isLockEnabled,
  setPin,
} from '../../../lib/appLock';

type Step = 'create' | 'confirm';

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
  const [biometric, setBiometric] = useState(() => isBiometricEnabled());
  const [biometricSupported, setBiometricSupported] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void isBiometricSupported().then((supported) => {
      if (!cancelled) setBiometricSupported(supported);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('create');
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPinValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  const openForm = () => {
    setStep('create');
    setFirstPin('');
    setPinValue('');
    setError('');
    setOpen(true);
  };

  const changePin = (next: string) => {
    if (busy) return;
    setPinValue(next.slice(0, PIN_LENGTH));
    if (error) setError('');
  };

  useEffect(() => {
    if (!open || pin.length !== PIN_LENGTH || saving.current) return;

    if (step === 'create') {
      setFirstPin(pin);
      setPinValue('');
      setStep('confirm');
      setError('');
      return;
    }

    if (pin !== firstPin) {
      setPinValue('');
      setError('הקוד לא תואם. נסו שוב.');
      return;
    }

    let cancelled = false;
    saving.current = true;
    setBusy(true);
    void setPin(pin).then((saved) => {
      if (cancelled) return;
      saving.current = false;
      setBusy(false);
      if (!saved) {
        setPinValue('');
        setError('לא הצלחנו לשמור את הקוד במכשיר הזה');
        return;
      }
      setEnabled(true);
      setOpen(false);
      toast.success('הנעילה הופעלה במכשיר הזה');
    });

    return () => {
      cancelled = true;
      saving.current = false;
      setBusy(false);
    };
  }, [open, pin, step, firstPin, toast]);

  const restart = () => {
    setStep('create');
    setFirstPin('');
    setPinValue('');
    setError('');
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
    setBiometric(false);
    toast.success('הנעילה בוטלה');
  };

  const toggleBiometric = async (next: boolean) => {
    if (!next) {
      disableBiometric();
      setBiometric(false);
      toast.success('הפתיחה הביומטרית בוטלה');
      return;
    }
    const ok = await enableBiometric();
    setBiometric(ok);
    if (ok) {
      toast.success('הפתיחה הביומטרית הופעלה במכשיר הזה');
    } else {
      toast.error('לא הצלחנו להפעיל זיהוי ביומטרי במכשיר הזה');
    }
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

        {enabled && biometricSupported && (
          <SwitchRow
            label="פתיחה עם זיהוי ביומטרי"
            checked={biometric}
            onChange={(next) => void toggleBiometric(next)}
            description="Face ID או טביעת אצבע של המכשיר, במקום הקלדת הקוד"
          />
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
            {step === 'confirm' && (
              <button type="button" className="btn-ghost btn-sm" onClick={restart} disabled={busy}>
                בחירת קוד אחר
              </button>
            )}
            <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>
              ביטול
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-center text-sm text-ink-secondary">
            {step === 'create'
              ? `הקלידו קוד חדש של ${PIN_LENGTH} ספרות`
              : 'הקלידו שוב את אותו הקוד לאימות'}
          </p>

          <PinInput
            key={step}
            length={PIN_LENGTH}
            value={pin}
            onChange={changePin}
            error={error}
            disabled={busy}
            label={step === 'create' ? 'קוד חדש' : 'אימות הקוד'}
          />
        </div>
      </Modal>
    </SectionCard>
  );
};

export default LockSection;
