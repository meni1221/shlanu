// Families, memberships and invitations.

import type { Currency, Locale } from './common';
import type { UserRole } from './auth';

export interface Family {
  id: string;
  name: string;
  defaultLocale: Locale;
  defaultCurrency: Currency;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMembership {
  id: string;
  familyId: string;
  userId: string;
  role: UserRole;
  joinedAt: string;
}

/** A member of the active family, as returned by `GET /api/v1/families/members`. */
export interface FamilyMember {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  joinedAt: string;
  isYou: boolean;
}

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED';

/** A pending/accepted/expired invitation for the active family. */
export interface FamilyInvitation {
  id: string;
  email: string;
  role: UserRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
}

/** `GET /api/v1/families/current`. */
export interface CurrentFamily {
  id: string;
  name: string;
  defaultCurrency: Currency;
  defaultLocale: Locale;
  timezone: string;
  memberCount: number;
}

/** `GET /api/v1/families/invitations/preview` — what an invite link opens. */
export interface InvitationPreview {
  email: string;
  familyName: string;
  role: UserRole;
  status: InvitationStatus;
  expiresAt: string;
}
