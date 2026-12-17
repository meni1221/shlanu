import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type {
  CategoryKind,
  CurrentFamily,
  FamilyCategories,
  FamilyInvitation,
  FamilyMember,
  UserRole,
} from '../lib/types';

const membersKey = ['family', 'members'];
const invitationsKey = ['family', 'invitations'];
const currentKey = ['family', 'current'];
const categoriesKey = ['family', 'categories'];

const EMPTY_CATEGORIES: FamilyCategories = { task: [], event: [], expense: [] };

export const useCurrentFamily = () => {
  return useQuery({
    queryKey: currentKey,
    queryFn: async () =>
      (await api.get<{ data: CurrentFamily }>('/api/v1/families/current')).data,
  });
};

/** Updates the family name, currency, language and timezone (owner only). */
export const useUpdateFamily = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      name?: string;
      defaultCurrency?: 'ILS' | 'USD' | 'EUR' | 'GBP';
      defaultLocale?: 'he' | 'en';
      timezone?: string;
    }) => api.patch<{ data: CurrentFamily }>('/api/v1/families/current', payload),
    onSuccess: (response) => {
      if (response?.data) client.setQueryData(currentKey, response.data);
      void client.invalidateQueries({ queryKey: currentKey });
      void client.invalidateQueries({ queryKey: membersKey });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useFamilyMembers = () => {
  return useQuery({
    queryKey: membersKey,
    queryFn: async () =>
      (await api.get<{ data: FamilyMember[] }>('/api/v1/families/members')).data ?? [],
  });
};

/** The categories this family added on top of the built-in presets. */
export const useFamilyCategories = () => {
  return useQuery({
    queryKey: categoriesKey,
    queryFn: async () =>
      (await api.get<{ data: FamilyCategories }>('/api/v1/families/categories')).data ??
      EMPTY_CATEGORIES,
    staleTime: 5 * 60 * 1000,
  });
};

/** Adds a custom category to the family and makes it available immediately. */
export const useAddCategory = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (payload: { kind: CategoryKind; name: string }) =>
      api.post<{ data: FamilyCategories }>('/api/v1/families/categories', payload),
    onSuccess: (response) => {
      if (response?.data) client.setQueryData(categoriesKey, response.data);
      void client.invalidateQueries({ queryKey: categoriesKey });
    },
  });
};

/** Changes a member's permission role (owner only; the API guards the last owner). */
export const useUpdateMemberRole = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (payload: { userId: string; role: UserRole }) =>
      api.patch<{ data: FamilyMember }>(
        `/api/v1/families/members/${payload.userId}/role`,
        { role: payload.role }
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: membersKey });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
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
      void client.invalidateQueries({ queryKey: ['dashboard'] });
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

export const useFamilyInvitations = () => {
  return useQuery({
    queryKey: invitationsKey,
    queryFn: async () =>
      (await api.get<{ data: FamilyInvitation[] }>('/api/v1/families/invitations')).data ?? [],
  });
};

/** Creates an invitation and returns its copyable `inviteUrl`. */
export const useCreateInvitation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (payload: { email: string; role: UserRole }) =>
      api.post<{
        data: {
          id: string;
          email: string;
          role: UserRole;
          inviteUrl: string;
          emailSent: boolean;
          expiresAt: string;
        };
      }>('/api/v1/families/invitations', payload),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: invitationsKey });
    },
  });
};

export const useRevokeInvitation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) =>
      api.del<{ success: boolean }>(`/api/v1/families/invitations/${invitationId}`),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: invitationsKey });
    },
  });
};

/** Accepts an invite token, then refreshes everything family-scoped. */
export const useAcceptInvitation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (token: string) =>
      api.post<{ success: boolean; familyId: string }>('/api/v1/families/invitations/accept', {
        token,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: currentKey });
      void client.invalidateQueries({ queryKey: membersKey });
      void client.invalidateQueries({ queryKey: ['auth'] });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
      void client.invalidateQueries({ queryKey: ['tasks'] });
      void client.invalidateQueries({ queryKey: ['calendar'] });
      void client.invalidateQueries({ queryKey: ['budget'] });
      void client.invalidateQueries({ queryKey: ['baby'] });
    },
  });
};
