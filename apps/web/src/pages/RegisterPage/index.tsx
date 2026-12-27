import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconUserPlus } from '@tabler/icons-react';
import AuthCard from '../../components/layout/AuthCard';
import AuthDivider from '../../components/auth/AuthDivider';
import GoogleRegisterButton from '../../components/auth/GoogleRegisterButton';
import { useSeo } from '../../hooks/useSeo';
import { api, ApiError } from '../../lib/api';
import { isServerDestination, postAuthDestination } from '../../lib/postAuth';
import { completePinResetAfterSignIn } from '../../lib/appLock';
import { deviceTimezone } from '../../lib/deviceTimezone';
import { markPartnerInvitePending } from '../../lib/partnerInvite';
import { useToast } from '../../hooks/useToast';
import type { AuthUser } from '../../hooks/useAuth';
import { registerSchema, type RegisterFormData } from './schemas';
import { t } from '../../lib/i18n';
import PasswordInput from '../../components/ui/PasswordInput';

const RegisterPage = () => {
  useSeo({ title: t('הרשמה'), noIndex: true, path: '/register' });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState('');
  const invite = searchParams.get('invite');
  const share = searchParams.get('share');
  const invitedEmail = searchParams.get('email') ?? '';
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: invitedEmail },
  });

  // Google sign-in here can land in an existing account; a forgotten lock
  // PIN is cleared once the account credentials were accepted.
  const finishSignIn = (user: AuthUser) => {
    if (completePinResetAfterSignIn()) {
      toast.success(t('הקוד הישן בוטל. אפשר להגדיר קוד חדש בהגדרות.'));
    }
    queryClient.setQueryData(['auth'], user);
    const destination = postAuthDestination(searchParams.toString());
    if (isServerDestination(destination)) window.location.assign(destination);
    else navigate(destination);
  };

  const loginLink = () => {
    const params = new URLSearchParams();
    if (invite) params.set('invite', invite);
    if (share) params.set('share', share);
    if (invitedEmail) params.set('email', invitedEmail);
    return params.size > 0 ? `/login?${params.toString()}` : '/login';
  };

  const onSubmit = async (data: RegisterFormData) => {
    setError('');
    try {
      const result = await api.post<{ user: AuthUser }>('/api/v1/auth/register', {
        displayName: data.displayName,
        email: data.email,
        timezone: deviceTimezone(),
        password: data.password,
      });

      if (!invite) markPartnerInvitePending();
      // Seed the auth cache before navigating, otherwise `ProtectedRoute` still
      // sees the cached anonymous session and sends the user back to /login.
      finishSignIn(result.user);
    } catch (err) {
      // `ApiError` carries the server's Hebrew message (e.g. the 409 for an
      // address that is already registered).
      setError(err instanceof ApiError ? err.message : t('שגיאה בהרשמה'));
    }
  };

  const registerWithGoogle = async (code: string) => {
    setError('');
    try {
      const result = await api.post<{ user: AuthUser }>('/api/v1/auth/google/code', {
        code,
        timezone: deviceTimezone(),
      });
      if (!invite) markPartnerInvitePending();
      finishSignIn(result.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('שגיאה בהרשמה עם Google'));
    }
  };

  return (
    <AuthCard title={t('הרשמה')} subtitle={t('צרו חשבון והתחילו לנהל את המשפחה')} error={error}>
      {googleClientId && (
        <>
          <GoogleRegisterButton
            clientId={googleClientId}
            onCode={registerWithGoogle}
            onError={setError}
          />
          <AuthDivider />
        </>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="displayName" className="label">
            {t('שם מלא')}
          </label>
          <input
            id="displayName"
            type="text"
            className={`input ${errors.displayName ? 'input-error' : ''}`}
            placeholder={t('ישראל ישראלי')}
            {...register('displayName')}
          />
          {errors.displayName && (
            <p className="mt-1 text-xs text-error">{errors.displayName.message}</p>
          )}
        </div>
        <div>
          <label htmlFor="email" className="label">
            {t('אימייל')}
          </label>
          <input
            id="email"
            type="email"
            className={`input ${errors.email ? 'input-error' : ''}`}
            placeholder="you@example.com"
            {...register('email')}
          />
          {errors.email && <p className="mt-1 text-xs text-error">{errors.email.message}</p>}
        </div>
        <div>
          <label htmlFor="password" className="label">
            {t('סיסמה')}
          </label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            className={`input ${errors.password ? 'input-error' : ''}`}
            placeholder={t('לפחות 8 תווים')}
            {...register('password')}
          />
          {errors.password && <p className="mt-1 text-xs text-error">{errors.password.message}</p>}
        </div>
        <div>
          <label htmlFor="confirmPassword" className="label">
            {t('אימות סיסמה')}
          </label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            className={`input ${errors.confirmPassword ? 'input-error' : ''}`}
            placeholder={t('וודאו את הסיסמה')}
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-error">{errors.confirmPassword.message}</p>
          )}
        </div>
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          <IconUserPlus className="h-4 w-4" />
          {isSubmitting ? t('נרשם...') : t('הרשמה')}
        </button>
      </form>

      {/* Shown for both sign-up paths (email form above, Google button at the
          top of the card), so consent is on screen before either is used. */}
      <p className="mt-4 text-center text-xs leading-relaxed text-ink-secondary">
        {t('בהרשמה אתם מאשרים את')}{' '}
        <Link to="/terms" className="font-medium text-forest-text hover:underline">
          {t('תנאי השימוש')}
        </Link>{' '}
        {t('ואת')}{' '}
        <Link to="/privacy" className="font-medium text-forest-text hover:underline">
          {t('מדיניות הפרטיות')}
        </Link>
        .
      </p>

      <p className="mt-4 text-center text-sm text-ink-secondary">
        {t('כבר יש לכם חשבון?')}{' '}
        <Link to={loginLink()} className="font-medium text-forest-text hover:underline">
          {t('התחברו')}
        </Link>
      </p>
    </AuthCard>
  );
};

export default RegisterPage;
