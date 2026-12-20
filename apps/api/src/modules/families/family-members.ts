/** Pure shaping of member and invitation rows for the API. */

export interface MemberRow {
  userId: string;
  role: string;
  joinedAt: Date;
  user: { displayName: string; email: string };
}

/** Owners first, then by joining order. */
export const compareMembers = (
  a: { role: string; joinedAt: Date },
  b: { role: string; joinedAt: Date }
): number => {
  const ownerDiff = (a.role === 'OWNER' ? 0 : 1) - (b.role === 'OWNER' ? 0 : 1);
  if (ownerDiff !== 0) return ownerDiff;
  return a.joinedAt.getTime() - b.joinedAt.getTime();
};

export const toMember = (membership: MemberRow, currentUserId: string, role = membership.role) => ({
  id: membership.userId,
  displayName: membership.user.displayName,
  email: membership.user.email,
  role,
  joinedAt: membership.joinedAt,
  isYou: membership.userId === currentUserId,
});

export type InvitationStatus = 'ACCEPTED' | 'EXPIRED' | 'PENDING';

export const invitationStatus = (
  invitation: { acceptedAt: Date | null; expiresAt: Date },
  now: number
): InvitationStatus =>
  invitation.acceptedAt ? 'ACCEPTED' : invitation.expiresAt.getTime() < now ? 'EXPIRED' : 'PENDING';
