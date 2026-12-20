import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { FamilyMember, UserRole } from '../../lib/types';
import { currentKey, dashboardKey, membersKey } from './keys';

export const useFamilyMembers = () => {
  return useQuery({
    queryKey: membersKey,
    queryFn: async () =>
      (await api.get<{ data: FamilyMember[] }>('/api/v1/families/members')).data ?? [],
  });
};

/** Changes a member's permission role (owner only; the API guards the last owner). */
export const useUpdateMemberRole = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (payload: { userId: string; role: UserRole }) =>
      api.patch<{ data: FamilyMember }>(`/api/v1/families/members/${payload.userId}/role`, {
        role: payload.role,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: membersKey });
      void client.invalidateQueries({ queryKey: dashboardKey });
    },
  });
};

/** Removes a member from the family (owner only; the API guards the last owner). */
export const useRemoveMember = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) =>
      api.del<{ success: boolean }>(`/api/v1/families/members/${userId}`),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: membersKey });
      void client.invalidateQueries({ queryKey: currentKey });
      void client.invalidateQueries({ queryKey: dashboardKey });
    },
  });
};
