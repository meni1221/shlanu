import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { CurrentFamily } from '../../lib/types';
import { currentKey, dashboardKey, membersKey } from './keys';

export const useCurrentFamily = () => {
  return useQuery({
    queryKey: currentKey,
    queryFn: async () => (await api.get<{ data: CurrentFamily }>('/api/v1/families/current')).data,
  });
};

/** Updates the family name, currency, language and timezone (owner only). */
export const useUpdateFamily = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      name?: string;
      defaultCurrency?: 'ILS' | 'USD' | 'EUR' | 'GBP';
      defaultLocale?: 'he' | 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ru' | 'pt-BR';
      timezone?: string;
    }) => api.patch<{ data: CurrentFamily }>('/api/v1/families/current', payload),
    onSuccess: (response) => {
      if (response?.data) client.setQueryData(currentKey, response.data);
      void client.invalidateQueries({ queryKey: currentKey });
      void client.invalidateQueries({ queryKey: membersKey });
      void client.invalidateQueries({ queryKey: dashboardKey });
    },
  });
};

/**
 * Leaves the current family. Everything cached is family-scoped, so the
 * whole cache is dropped and the next screen resolves the new family
 * (another membership, or none) from scratch.
 */
export const useLeaveFamily = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => api.post<{ success: boolean }>('/api/v1/families/leave'),
    onSuccess: () => {
      client.clear();
    },
  });
};
