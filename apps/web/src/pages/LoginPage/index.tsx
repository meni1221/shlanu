import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconLogin } from '@tabler/icons-react';
import AuthCard from '../../components/layout/AuthCard';
import AuthDivider from '../../components/auth/AuthDivider';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import { useSeo } from '../../hooks/useSeo';
import { api, ApiError } from '../../lib/api';
import { postAuthDestination } from '../../lib/postAuth';
import type { AuthUser } from '../../hooks/useAuth';
import { loginSchema, type LoginFormData } from './schemas';

const LoginPage = () => {
  useSeo({ title: 'התחברות', noIndex: true, path: '/login' });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const invite = searchParams.get('invite');
  const invitedEmail = searchParams.get('email') ?? '';
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: invitedEmail },
  });

  const registerLink = () => {
    const params = new URLSearchParams();
    if (invite) params.set('invite', invite);
    if (invitedEmail) params.set('email', invitedEmail);
    return params.size > 0 ? `/register?${params.toString()}` : '/register';
  };

  const onSubmit = async (data: LoginFormData) => {
    setError('');
    try {
      const result = await api.post<{ user: AuthUser }>('/api/v1/auth/login', data);

      // Seed the auth cache before navigating: `ProtectedRoute` reads it
      // immediately, and a stale `null` would bounce the user back here.
      queryClient.setQueryData(['auth'], result.user);
      navigate(postAuthDestination(searchParams.toString()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'שגיאה בהתחברות');
    }
  };

  const loginWithGoogle = async (credential: string) => {
    setError('');
    try {
      const result = await api.post<{ user: AuthUser }>('/api/v1/auth/google', { credential });
      queryClient.setQueryData(['auth'], result.user);
      navigate(postAuthDestination(searchParams.toString()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'שגיאה בהתחברות עם Google');
    }
  };

  return (
    <AuthCard title="התחברות" subtitle="הזינו את הפרטים שלכם כדי להיכנס למשפחה" error={error}>
      {googleClientId && (
        <>
          <GoogleSignInButton clientId={googleClientId} onCredential={loginWithGoogle} />
          <AuthDivider />
        </>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="email" className="label">
            אימייל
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
            סיסמה
          </label>
          <input
            id="password"
            type="password"
            className={`input ${errors.password ? 'input-error' : ''}`}
            placeholder="••••••••"
            {...register('password')}
          />
          {errors.password && <p className="mt-1 text-xs text-error">{errors.password.message}</p>}
          <div className="mt-1 text-end">
            <Link to="/forgot-password" className="text-xs font-medium text-forest hover:underline">
              שכחתי סיסמה
            </Link>
          </div>
        </div>
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          <IconLogin className="h-4 w-4" />
          {isSubmitting ? 'מתחבר...' : 'התחברות'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-ink-secondary">
        אין לכם חשבון?{' '}
        <Link to={registerLink()} className="font-medium text-forest hover:underline">
          הירשמו
        </Link>
      </p>
    </AuthCard>
  );
};

export default LoginPage;
