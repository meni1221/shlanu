import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { CaregiverBaby } from '../lib/types';

/**
 * The babies this user cares for as an invited caregiver, across families.
 * Empty for a regular user — that emptiness is what keeps the
 * "הבית שלי | התינוקות שלי" switch hidden until an invitation is accepted.
 */
export const useCaregiverBabies = () => {
  const query = useQuery({
    queryKey: ['caregiver', 'babies'],
    queryFn: async () =>
      (await api.get<{ data: CaregiverBaby[] }>('/api/v1/caregiver/babies')).data ?? [],
  });
  return {
    babies: query.data ?? [],
    isCaregiver: (query.data?.length ?? 0) > 0,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
};
