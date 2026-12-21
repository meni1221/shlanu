import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../mail/mail.service';
import { invitationMessage } from '../../mail/messages';
import { hashToken, sessionStore } from '../auth/session.store';
import type { CreateInvitationDto } from './dto';
import {
  FAMILIES_MESSAGES,
  INVITATION_TOKEN_BYTES,
  INVITATION_TTL_MS,
  QR_INVITATION_TTL_MS,
} from './families.constants';
import { invitationStatus } from './family-members';
import { frontendUrl } from './family-validation';

/** The owner check the service owns, with the message for each action. */
export type AssertFamilyOwner = (
  familyId: string,
  userId: string,
  message: string
) => Promise<void>;

/**
 * Family invitations: create (with the mail), preview, revoke and accept.
 * Kept apart from `FamiliesService`, which delegates its invitation
 * methods here unchanged.
 */
export class FamilyInvitations {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly logger: Logger,
    private readonly assertOwner: AssertFamilyOwner
  ) {}

  async getInvitations(familyId: string) {
    if (!familyId) {
      return { data: [] };
    }

    const invitations = await this.prisma.familyInvitation.findMany({
      where: { familyId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    const now = Date.now();

    return {
      data: invitations.map((invitation) => ({
        id: invitation.id,
        email: invitation.email,
        channel: invitation.channel,
        role: invitation.role,
        status: invitationStatus(invitation, now),
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      })),
    };
  }

  async createInvitation(familyId: string, currentUserId: string, dto: CreateInvitationDto) {
    await this.assertOwner(familyId, currentUserId, FAMILIES_MESSAGES.ownerOnlyInvite);

    const email = dto.email.toLowerCase().trim();

    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const alreadyMember = await this.prisma.familyMembership.findFirst({
        where: { familyId, userId: existingUser.id },
        select: { id: true },
      });
      if (alreadyMember) {
        throw new ConflictException(FAMILIES_MESSAGES.alreadyMember);
      }
    }

    const pending = await this.prisma.familyInvitation.findFirst({
      where: {
        familyId,
        email,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (pending) {
      throw new ConflictException(FAMILIES_MESSAGES.pendingInvitationExists);
    }

    const rawToken = randomBytes(INVITATION_TOKEN_BYTES).toString('hex');

    const invitation = await this.prisma.familyInvitation.create({
      data: {
        familyId,
        email,
        role: dto.role ?? 'MEMBER',
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
        createdByUserId: currentUserId,
      },
    });

    const inviteUrl = `${frontendUrl()}/invite/${rawToken}`;

    const [family, inviter] = await Promise.all([
      this.prisma.family.findUnique({ where: { id: familyId }, select: { name: true } }),
      this.prisma.user.findUnique({ where: { id: currentUserId }, select: { displayName: true } }),
    ]);

    const emailSent = await this.mail.send(
      email,
      invitationMessage({
        familyName: family?.name ?? FAMILIES_MESSAGES.defaultFamilyName,
        inviterName: inviter?.displayName ?? FAMILIES_MESSAGES.defaultInviterName,
        link: inviteUrl,
      })
    );

    if (!emailSent && process.env.NODE_ENV !== 'production') {
      this.logger.warn(`Mail is not configured. Invitation link for ${email}: ${inviteUrl}`);
    }

    return {
      data: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        inviteUrl,
        emailSent,
        expiresAt: invitation.expiresAt,
      },
    };
  }

  /**
   * A scan-to-join invitation: no email address, single use, 15 minutes.
   * Creating a new code revokes the previous pending QR code for the family,
   * and the role is always MEMBER.
   */
  async createQrInvitation(familyId: string, currentUserId: string) {
    await this.assertOwner(familyId, currentUserId, FAMILIES_MESSAGES.ownerOnlyInvite);

    await this.prisma.familyInvitation.updateMany({
      where: { familyId, channel: 'QR', acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    const rawToken = randomBytes(INVITATION_TOKEN_BYTES).toString('hex');
    const invitation = await this.prisma.familyInvitation.create({
      data: {
        familyId,
        email: null,
        channel: 'QR',
        role: 'MEMBER',
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + QR_INVITATION_TTL_MS),
        createdByUserId: currentUserId,
      },
    });

    return {
      data: {
        id: invitation.id,
        email: null,
        channel: invitation.channel,
        role: invitation.role,
        inviteUrl: `${frontendUrl()}/invite/${rawToken}`,
        emailSent: false,
        expiresAt: invitation.expiresAt,
      },
    };
  }

  /**
   * What an invitation link opens: the family name and the invited address,
   * without requiring a session. No token hash and no member data goes out.
   */
  async previewInvitation(token: string) {
    if (!token) {
      throw new BadRequestException(FAMILIES_MESSAGES.invitationLinkMissing);
    }

    const invitation = await this.prisma.familyInvitation.findFirst({
      where: { tokenHash: hashToken(token), revokedAt: null },
    });

    if (!invitation) {
      throw new NotFoundException(FAMILIES_MESSAGES.invitationInvalid);
    }

    const family = await this.prisma.family.findUnique({
      where: { id: invitation.familyId },
      select: { name: true },
    });
    const now = Date.now();

    return {
      data: {
        email: invitation.email,
        channel: invitation.channel,
        familyName: family?.name ?? FAMILIES_MESSAGES.defaultFamilyName,
        role: invitation.role,
        status: invitationStatus(invitation, now),
        expiresAt: invitation.expiresAt,
      },
    };
  }

  async revokeInvitation(familyId: string, currentUserId: string, invitationId: string) {
    await this.assertOwner(familyId, currentUserId, FAMILIES_MESSAGES.ownerOnlyRevokeInvitation);

    const { count } = await this.prisma.familyInvitation.updateMany({
      where: { id: invitationId, familyId },
      data: { revokedAt: new Date() },
    });

    if (count === 0) {
      throw new NotFoundException(FAMILIES_MESSAGES.invitationNotFound);
    }

    return { success: true };
  }

  async acceptInvitation(userId: string, token: string, sessionToken?: string) {
    const invitation = await this.prisma.familyInvitation.findFirst({
      where: {
        tokenHash: hashToken(token),
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!invitation) {
      throw new NotFoundException(FAMILIES_MESSAGES.invitationInvalid);
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(FAMILIES_MESSAGES.userNotFound);
    }

    if (invitation.email && user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new ForbiddenException(FAMILIES_MESSAGES.invitationWrongAddress);
    }

    const familyId = invitation.familyId;

    // Claim the invitation atomically so two scans cannot both join.
    const { count } = await this.prisma.familyInvitation.updateMany({
      where: {
        id: invitation.id,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { acceptedAt: new Date() },
    });
    if (count === 0) {
      throw new NotFoundException(FAMILIES_MESSAGES.invitationInvalid);
    }

    const existingMembership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { id: true },
    });
    if (!existingMembership) {
      await this.prisma.familyMembership.create({
        data: { familyId, userId, role: invitation.role },
      });
    }

    // Switch the active family for the current session (best-effort).
    if (sessionToken) {
      const key = hashToken(sessionToken);
      const session = await sessionStore.get(key);
      if (session) {
        await sessionStore.set(key, { ...session, familyId });
      }
    }

    return { success: true, familyId };
  }

}
