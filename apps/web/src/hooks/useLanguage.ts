import { useAuth } from './useAuth';
import { useUpdateProfile } from './useSettings';
import { getStoredLocale, normalizeLocale, switchLocale } from '../lib/locale';
import type { Locale } from '../lib/types';

export const useLanguage = () => {
  const { user } = useAuth();
  const updateProfile = useUpdateProfile();
  const locale = user ? normalizeLocale(user.preferredLocale) : getStoredLocale();

  const changeLanguage = async (next: Locale) => {
    if (next === locale || updateProfile.isPending) return;
    if (user) await updateProfile.mutateAsync({ preferredLocale: next });
    const stored = getStoredLocale();
    switchLocale(next);
    if (stored === next) window.location.reload();
  };

  return {
    locale,
    changeLanguage,
    isPending: updateProfile.isPending,
    isError: updateProfile.isError,
  };
};
