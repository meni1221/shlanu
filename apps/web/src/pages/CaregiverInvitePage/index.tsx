import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AuthCard from '../../components/layout/AuthCard';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { useAuth } from '../../hooks/useAuth';
import { useSeo } from '../../hooks/useSeo';
import { useToast } from '../../hooks/useToast';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import type { CaregiverInvitationPreview } from '../../lib/types';
import { t } from '../../lib/i18n';

/**
 * The page a caregiver invitation link opens. It says plainly what the
 * access covers — one baby's routine, nothing else of the family — and
 * accepting is a deliberate click after signing in, never a side effect
 * of opening the link.
 */
const CaregiverInvitePage = () => {
  useSeo({ title: t('הזמנה למטפלת'), noIndex: true });
  const { token = '' } = useParams();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const toast = useToast();
  const [accepted, setAccepted] = useState(false);

  const {
    data: preview,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['caregiver-invitation', token],
    queryFn: async () =>
      (
        await api.get<{ data: CaregiverInvitationPreview }>(
          `/api/v1/caregiver/invitations/preview?token=${encodeURIComponent(token)}`,
        )
      ).data,
    enabled: Boolean(token),
    retry: false,
  });

  const accept = useMutation({
    mutationFn: () => api.post('/api/v1/caregiver/invitations/accept', { token }),
    onSuccess: () => {
      setAccepted(true);
      void client.invalidateQueries({ queryKey: ['caregiver'] });
      toast.success(t('הגישה אושרה. התינוק מחכה במסך התינוקות שלי.'));
      navigate('/app/caregiver');
    },
  });

  const next = encodeURIComponent(token);

  return (
    <AuthCard title={t('הזמנה למטפלת')} subtitle={t('גישה לשגרת תינוק אחד בלבד')} error="">
      {isLoading || authLoading ? (
        <div className="flex justify-center py-8">
          <LoadingSpinner size="lg" />
        </div>
      ) : isError || !preview ? (
        <p className="text-center text-sm text-error" role="alert">
          {errorMessage(error)}
        </p>
      ) : preview.status !== 'PENDING' && !accepted ? (
        <p className="text-center text-sm text-ink-secondary">
          {preview.status === 'ACCEPTED'
            ? t('ההזמנה הזו כבר נוצלה.')
            : t('תוקף ההזמנה פג. בקשו מההורים לשלוח הזמנה חדשה.')}
        </p>
      ) : (
        <div className="space-y-4">
          <p className="text-center text-sm text-ink-secondary">
            {t('משפחת {0} מזמינה אותך לעקוב אחרי שגרת התינוק של {1}.', [
              preview.familyName,
              preview.babyName,
            ])}
          </p>
          <ul className="space-y-1 text-sm text-ink-secondary">
            <li>✓ {t('רואה ומוסיפה רק בשגרת התינוק: הזנה, שינה, חיתול והערה')}</li>
            <li>✕ {t('קניות, משימות, תקציב ויומן של המשפחה לא גלויים')}</li>
            <li>✓ {t('הבית הפרטי שלך נשאר שלך, בנפרד')}</li>
          </ul>
          {isAuthenticated ? (
            <>
              <button
                type="button"
                className="btn-primary w-full"
                disabled={accept.isPending}
                onClick={() => accept.mutate()}
              >
                {t('אישור גישה לתינוק')}
              </button>
              {accept.isError && (
                <p className="text-center text-sm text-error" role="alert">
                  {errorMessage(accept.error)}
                </p>
              )}
            </>
          ) : (
            <>
              <Link to={`/register?caregiver=${next}`} className="btn-primary w-full">
                {t('הרשמה ואישור גישה')}
              </Link>
              <Link to={`/login?caregiver=${next}`} className="btn-secondary w-full">
                {t('התחברות')}
              </Link>
            </>
          )}
        </div>
      )}
    </AuthCard>
  );
};

export default CaregiverInvitePage;
