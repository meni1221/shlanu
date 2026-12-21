import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { FamilyInvitation, UserRole } from '../../lib/types';
import { currentKey, dashboardKey, invitationsKey, membersKey } from './keys';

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
          email: string | null;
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

/** Creates a single-use scan-to-join QR invitation (15 minutes, no email). */
export const useCreateQrInvitation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () =>
      api.post<{
        data: {
          id: string;
          email: null;
          channel: 'QR';
          role: UserRole;
          inviteUrl: string;
          emailSent: boolean;
          expiresAt: string;
        };
      }>('/api/v1/families/invitations/qr', {}),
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
      void client.invalidateQueries({ queryKey: dashboardKey });
      void client.invalidateQueries({ queryKey: ['tasks'] });
      void client.invalidateQueries({ queryKey: ['calendar'] });
      void client.invalidateQueries({ queryKey: ['budget'] });
      void client.invalidateQueries({ queryKey: ['baby'] });
    },
  });
};
