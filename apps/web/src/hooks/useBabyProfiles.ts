import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { errorMessage } from '../lib/errorMessage';
import type { BabyProfile } from '../lib/types';
import type { ProfileFormData } from '../components/baby/schemas';
import { useToast } from './useToast';
import { t } from '../lib/i18n';

interface UseBabyProfilesOptions {
  /** Called with the new profile's id after a baby is added. */
  onProfileAdded?: (id: string) => void;
}

/**
 * The family's babies, and adding, editing and removing them.
 *
 * Shared by every screen that can offer a baby: the baby routine itself,
 * the home card for families with no baby yet, the settings section, and
 * the navigation, which shows the baby tab only while a baby exists.
 */
export const useBabyProfiles = ({ onProfileAdded }: UseBabyProfilesOptions = {}) => {
  const client = useQueryClient();
  const toast = useToast();

  const query = useQuery({
    queryKey: ['baby', 'profiles'],
    queryFn: async () =>
      (await api.get<{ data: BabyProfile[] }>('/api/v1/baby/profiles')).data ?? [],
  });

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ['baby'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveProfile = useMutation({
    mutationFn: ({ id, values }: { id: string | null; values: ProfileFormData }) => {
      const body = {
        displayName: values.displayName,
        dateOfBirth: values.dateOfBirth ? new Date(values.dateOfBirth).toISOString() : undefined,
        color: values.color,
      };

      return id
        ? api.patch<{ data: BabyProfile }>(`/api/v1/baby/profiles/${id}`, body)
        : api.post<{ data: BabyProfile }>('/api/v1/baby/profiles', body);
    },
    onSuccess: (result, variables) => {
      invalidate();
      if (!variables.id && result?.data?.id) onProfileAdded?.(result.data.id);
      toast.success(variables.id ? t('הפרטים עודכנו') : t('התינוק/ת נוספו'));
    },
    onError: (error) => toast.error(t('שמירת הפרטים נכשלה'), errorMessage(error)),
  });

  const deleteProfile = useMutation({
    mutationFn: (profile: BabyProfile) =>
      api.del<{ deletedLogs: number }>(`/api/v1/baby/profiles/${profile.id}`),
    onSuccess: (result) => {
      invalidate();
      toast.success(
        t('הפרופיל נמחק'),
        result?.deletedLogs ? t('נמחקו גם {0} רשומות', [result.deletedLogs]) : undefined,
      );
    },
    onError: (error) => toast.error(t('מחיקת הפרופיל נכשלה'), errorMessage(error)),
  });

  return {
    profiles: query.data ?? [],
    /** True only once the server answered: never guess "no baby" while loading. */
    hasBaby: (query.data?.length ?? 0) > 0,
    profilesKnown: query.data !== undefined,
    profilesLoading: query.isLoading,
    profilesError: query.error,
    refetchProfiles: query.refetch,
    profilesFetching: query.isFetching,
    saveProfile,
    deleteProfile,
  };
};
