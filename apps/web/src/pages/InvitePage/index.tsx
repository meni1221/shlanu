import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { IconLogin, IconUserPlus } from '@tabler/icons-react';
import AuthCard from '../../components/layout/AuthCard';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { useAuth } from '../../hooks/useAuth';
import { useSeo } from '../../hooks/useSeo';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import type { InvitationPreview } from '../../lib/types';
import { t } from '../../lib/i18n';

/**
 * The page an invitation link opens.
 *
 * It works before signing in: a person who has never used Shlanu can see who
 * invited them and which address the invitation belongs to, then sign up from
 * here. The token is handed on to the settings screen, where accepting is a
 * deliberate click rather than a side effect of opening a link.
 */
const InvitePage = () => {
  useSeo({ title: t('הזמנה למשפחה'), noIndex: true });

  const { token = '' } = useParams();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const {
    data: preview,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['invitation', token],
    queryFn: async () =>
      (
        await api.get<{ data: InvitationPreview }>(
          `/api/v1/families/invitations/preview?token=${encodeURIComponent(token)}`,
        )
      ).data,
    enabled: Boolean(token),
    retry: false,
  });

  const invitePath = `/app/settings?invite=${encodeURIComponent(token)}`;
  const email = preview?.email ?? '';

  const content = () => {
    if (isLoading || authLoading) {
      return (
        <div className="flex justify-center py-8">
          <LoadingSpinner size="lg" />
        </div>
      );
    }

    if (isError || !preview) {
      return (
        <p className="text-center text-sm text-error" role="alert">
          {errorMessage(error)}
        </p>
      );
    }

    if (preview.status === 'ACCEPTED') {
      return (
        <div className="space-y-4 text-center">
          <p className="text-sm text-ink-secondary">{t('ההזמנה הזו כבר נוצלה.')}</p>
          <Link to={isAuthenticated ? '/app' : '/login'} className="btn-primary w-full">
            {isAuthenticated ? t('מעבר לאפליקציה') : t('התחברות')}
          </Link>
        </div>
      );
    }

    if (preview.status === 'EXPIRED') {
      return (
        <p className="text-center text-sm text-ink-secondary">
          {t('תוקף ההזמנה פג. בקשו מבעל/ת המשפחה לשלוח הזמנה חדשה.')}
        </p>
      );
    }

    return (
      <div className="space-y-4">
        {preview.email ? (
          <p className="text-center text-sm text-ink-secondary">
            {t('ההזמנה נשלחה לכתובת')}{' '}
            <span dir="ltr" className="font-medium text-ink">
              {preview.email}
            </span>
          </p>
        ) : (
          <p className="text-center text-sm text-ink-secondary">
            {t('הוזמנתם להצטרף למשפחה. אפשר להירשם עם כל כתובת אימייל.')}
          </p>
        )}

        {isAuthenticated ? (
          <>
            <Link to={invitePath} className="btn-primary w-full">
              <IconUserPlus className="h-4 w-4" />
              {t('הצטרפות למשפחה')}
            </Link>
            <p className="text-center text-xs text-ink-secondary">
              {t('אפשר לאשר את ההצטרפות במסך ההגדרות.')}
            </p>
          </>
        ) : (
          <>
            <Link
              to={`/register?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`}
              className="btn-primary w-full"
            >
              <IconUserPlus className="h-4 w-4" />
              {t('הרשמה והצטרפות')}
            </Link>
            <Link
              to={`/login?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`}
              className="btn-secondary w-full"
            >
              <IconLogin className="h-4 w-4" />
              {t('כבר יש לי חשבון')}
            </Link>
            {preview.email && (
              <p className="text-center text-xs text-ink-secondary">
                {t('כדאי להירשם עם הכתובת שאליה נשלחה ההזמנה.')}
              </p>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <AuthCard
      title={t('הזמנה למשפחה')}
      subtitle={preview ? t('הוזמנתם להצטרף ל״{0}״', [preview.familyName]) : t('בודקים את ההזמנה…')}
      error=""
    >
      {content()}
    </AuthCard>
  );
};

export default InvitePage;
