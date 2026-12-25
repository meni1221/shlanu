import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconCopy, IconMail, IconUserPlus } from '@tabler/icons-react';
import { useCreateInvitation } from '../../../../hooks/useFamily';
import { useToast } from '../../../../hooks/useToast';
import { inviteSchema, type InviteFormData } from '../schemas';
import { t } from '../../../../lib/i18n';
import QrInvite from '../QrInvite';

interface InviteFormProps {
  /** Only the family owner may invite new people. */
  canInvite: boolean;
}

/**
 * Invites someone by email and shows the resulting link, since the server does
 * not send mail yet.
 */
const InviteForm = ({ canInvite }: InviteFormProps) => {
  const createInvitation = useCreateInvitation();
  const toast = useToast();
  const [inviteUrl, setInviteUrl] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<'scan' | 'email'>('scan');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { role: 'MEMBER' },
  });

  const onSubmit = async (values: InviteFormData) => {
    setCopied(false);
    const response = await createInvitation.mutateAsync(values);
    setInviteUrl(response.data.inviteUrl);
    setInvitedEmail(response.data.email ?? '');
    setEmailSent(response.data.emailSent);
    reset({ email: '', role: 'MEMBER' });
    toast.success(response.data.emailSent ? t('ההזמנה נשלחה באימייל') : t('ההזמנה נוצרה'));
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success(t('הקישור הועתק'));
    } catch {
      setCopied(false);
      toast.error(t('העתקת הקישור נכשלה'));
    }
  };

  if (!canInvite) {
    return (
      <p className="mb-3 text-xs text-ink-secondary">
        {t('רק בעל/ת המשפחה יכולים להזמין חברים חדשים.')}
      </p>
    );
  }

  return (
    <>
      <div className="mb-3 flex gap-2" role="tablist" aria-label={t('אופן ההזמנה')}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'scan'}
          className={mode === 'scan' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
          onClick={() => setMode('scan')}
        >
          {t('סריקה')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'email'}
          className={mode === 'email' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
          onClick={() => setMode('email')}
        >
          {t('באימייל')}
        </button>
      </div>

      {mode === 'scan' && <QrInvite />}

      {mode === 'email' && (
      <form onSubmit={handleSubmit(onSubmit)} className="mb-3 space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="invite-email" className="label">
              {t('כתובת אימייל להזמנה')}
            </label>
            <input
              id="invite-email"
              type="email"
              dir="ltr"
              className={`input ${errors.email ? 'input-error' : ''}`}
              placeholder="name@example.com"
              {...register('email')}
            />
            {errors.email && <p className="mt-1 text-xs text-error">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="invite-role" className="label">
              {t('הרשאה')}
            </label>
            <select id="invite-role" className="input" {...register('role')}>
              <option value="MEMBER">{t('חבר/ה')}</option>
              <option value="OWNER">{t('בעל/ת המשפחה')}</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="btn-primary btn-sm"
          disabled={isSubmitting || createInvitation.isPending}
        >
          <IconUserPlus className="h-4 w-4" />
          {createInvitation.isPending ? t('יוצר הזמנה…') : t('יצירת הזמנה')}
        </button>

        {createInvitation.isError && (
          <p className="text-xs text-error" role="alert">
            {createInvitation.error instanceof Error
              ? createInvitation.error.message
              : t('יצירת ההזמנה נכשלה')}
          </p>
        )}
      </form>

      )}

      {mode === 'email' && inviteUrl && (
        <div className="mb-3 rounded-4 border border-forest-text/30 bg-sage-light px-3 py-2">
          <p className="text-xs font-medium text-forest-text">
            {emailSent ? t('ההזמנה נשלחה באימייל') : t('קישור ההזמנה נוצר')}
          </p>
          <p className="mb-2 text-xs text-ink-secondary">
            {emailSent
              ? t('האימייל נשלח לכתובת {0}. אפשר גם להעביר את הקישור ידנית.', [invitedEmail])
              : t('שליחת אימייל אינה מוגדרת בשרת — העבירו את הקישור ידנית למוזמן/ת.')}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              dir="ltr"
              className="input min-w-0 flex-1 text-xs"
              value={inviteUrl}
              readOnly
              onFocus={(event) => event.target.select()}
              aria-label={t('קישור הזמנה')}
            />
            <button type="button" className="btn-secondary btn-sm shrink-0" onClick={copyInvite}>
              <IconCopy className="h-4 w-4" />
              {copied ? t('הועתק') : t('העתקה')}
            </button>
            <a
              className="btn-secondary btn-sm shrink-0"
              href={`mailto:${invitedEmail}?subject=${encodeURIComponent(
                t('הזמנה להצטרף למשפחה ב״שלנו״'),
              )}&body=${encodeURIComponent(t('הוזמנתם להצטרף למשפחה ב״שלנו״.\\n\\n{0}', [inviteUrl]))}`}
            >
              <IconMail className="h-4 w-4" />
              {t('שליחה במייל')}
            </a>
          </div>
        </div>
      )}
    </>
  );
};

export default InviteForm;
