/**
 * Family hooks, split by domain: `current` (the family itself), `members`,
 * `categories` and `invitations`, sharing their query keys from `keys`.
 * This barrel keeps the public surface that `hooks/useFamily` always had.
 */

export { useCurrentFamily, useLeaveFamily, useUpdateFamily } from './current';
export { useFamilyMembers, useRemoveMember, useUpdateMemberRole } from './members';
export { useAddCategory, useFamilyCategories } from './categories';
export {
  useAcceptInvitation,
  useCreateInvitation,
  useCreateQrInvitation,
  useFamilyInvitations,
  useRevokeInvitation,
} from './invitations';
