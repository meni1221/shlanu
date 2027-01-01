import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { hashToken } from '../auth/session.store';
import { frontendUrl } from '../families/family-validation';
import { BabyService } from '../baby/baby.service';
import type { CreateBabyLogDto } from '../baby/dto/index';
import type { PageQueryDto } from '../../pagination/pagination';
import type { CreateCaregiverInvitationDto } from './dto/index';

/** A caregiver invitation link lives a week, like a family invitation. */
const CAREGIVER_INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;

/**
 * The caregiver role: a parent invites a caregiver to exactly one baby.
 *
 * The caregiver is never a family member. Access is a separate row naming
 * one baby, so shopping, budget, calendar and tasks of that family stay
 * unreachable — every caregiver endpoint checks the access row first and
 * only ever touches that baby's routine. The same user keeps their own
 * family beside the babies they care for, and can hold accesses to babies
 * from many families at once.
 */
@Injectable()
export class CaregiverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly baby: BabyService,
  ) {}

  /** Only a member of the family may invite, list or revoke for its babies. */
  private async assertFamilyMember(familyId: string, userId: string) {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { id: true },
    });
    if (!membership) {
      throw new ForbiddenException('רק חברי המשפחה יכולים לנהל מטפלות');
    }
  }

  private async babyInFamily(familyId: string, babyProfileId: string) {
    const baby = await this.prisma.babyProfile.findFirst({
      where: { id: babyProfileId, familyId },
    });
    if (!baby) throw new NotFoundException('פרופיל תינוק לא נמצא');
    return baby;
  }

  async createInvitation(
    familyId: string,
    currentUserId: string,
    dto: CreateCaregiverInvitationDto,
  ) {
    await this.assertFamilyMember(familyId, currentUserId);
    const baby = await this.babyInFamily(familyId, dto.babyProfileId);
    const email = dto.email?.toLowerCase().trim() || null;

    if (email) {
      const existing = await this.prisma.user.findUnique({ where: { email } });
      if (existing) {
        const access = await this.prisma.caregiverAccess.findFirst({
          where: { userId: existing.id, babyProfileId: baby.id, revokedAt: null },
          select: { id: true },
        });
        if (access) throw new ConflictException('למטפלת כבר יש גישה לתינוק הזה');
      }
    }

    const rawToken = randomBytes(TOKEN_BYTES).toString('hex');
    const invitation = await this.prisma.caregiverInvitation.create({
      data: {
        familyId,
        babyProfileId: baby.id,
        email,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + CAREGIVER_INVITATION_TTL_MS),
        createdByUserId: currentUserId,
      },
    });

    return {
      data: {
        id: invitation.id,
        babyProfileId: baby.id,
        babyName: baby.displayName,
        email,
        inviteUrl: `${frontendUrl()}/caregiver-invite/${rawToken}`,
        expiresAt: invitation.expiresAt,
      },
    };
  }

  /** What a caregiver invitation link opens, before signing in. */
  async previewInvitation(token: string) {
    if (!token) throw new BadRequestException('חסר קישור הזמנה');
    const invitation = await this.prisma.caregiverInvitation.findFirst({
      where: { tokenHash: hashToken(token), revokedAt: null },
      include: {
        babyProfile: { select: { displayName: true } },
        family: { select: { name: true } },
      },
    });
    if (!invitation) throw new NotFoundException('ההזמנה לא תקינה');
    const status = invitation.acceptedAt
      ? 'ACCEPTED'
      : invitation.expiresAt.getTime() <= Date.now()
        ? 'EXPIRED'
        : 'PENDING';
    return {
      data: {
        status,
        email: invitation.email,
        babyName: invitation.babyProfile.displayName,
        familyName: invitation.family.name,
        expiresAt: invitation.expiresAt,
      },
    };
  }

  /**
   * Accepting grants access to that one baby only. Re-accepting after a
   * revoke revives the same row instead of piling up copies.
   */
  async acceptInvitation(userId: string, token: string) {
    if (!token) throw new BadRequestException('חסר קישור הזמנה');
    const invitation = await this.prisma.caregiverInvitation.findFirst({
      where: { tokenHash: hashToken(token), revokedAt: null },
    });
    if (!invitation) throw new NotFoundException('ההזמנה לא תקינה');
    if (invitation.acceptedAt) throw new ConflictException('ההזמנה הזו כבר נוצלה');
    if (invitation.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('תוקף ההזמנה פג');
    }

    const access = await this.prisma.caregiverAccess.upsert({
      where: {
        userId_babyProfileId: { userId, babyProfileId: invitation.babyProfileId },
      },
      create: {
        userId,
        familyId: invitation.familyId,
        babyProfileId: invitation.babyProfileId,
      },
      update: { revokedAt: null, familyId: invitation.familyId },
    });
    await this.prisma.caregiverInvitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date(), acceptedByUserId: userId },
    });
    return { data: { accessId: access.id, babyProfileId: access.babyProfileId } };
  }

  /** The family's caregivers and pending invitations, for the parents. */
  async listForFamily(familyId: string, currentUserId: string) {
    await this.assertFamilyMember(familyId, currentUserId);
    const [accesses, invitations] = await Promise.all([
      this.prisma.caregiverAccess.findMany({
        where: { familyId, revokedAt: null },
        orderBy: { createdAt: 'asc' },
        include: {
          user: { select: { displayName: true, email: true } },
          babyProfile: { select: { displayName: true } },
        },
      }),
      this.prisma.caregiverInvitation.findMany({
        where: { familyId, revokedAt: null, acceptedAt: null },
        orderBy: { createdAt: 'desc' },
        include: { babyProfile: { select: { displayName: true } } },
      }),
    ]);
    const now = Date.now();
    return {
      data: {
        accesses: accesses.map((access) => ({
          id: access.id,
          babyProfileId: access.babyProfileId,
          babyName: access.babyProfile.displayName,
          caregiverName: access.user.displayName,
          caregiverEmail: access.user.email,
          createdAt: access.createdAt,
        })),
        invitations: invitations
          .filter((invitation) => invitation.expiresAt.getTime() > now)
          .map((invitation) => ({
            id: invitation.id,
            babyProfileId: invitation.babyProfileId,
            babyName: invitation.babyProfile.displayName,
            email: invitation.email,
            expiresAt: invitation.expiresAt,
            createdAt: invitation.createdAt,
          })),
      },
    };
  }

  /** One tap by a parent ends a caregiver's access to that baby. */
  async revokeAccess(familyId: string, currentUserId: string, accessId: string) {
    await this.assertFamilyMember(familyId, currentUserId);
    const { count } = await this.prisma.caregiverAccess.updateMany({
      where: { id: accessId, familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('גישת המטפלת לא נמצאה');
    return { success: true };
  }

  async revokeInvitation(familyId: string, currentUserId: string, invitationId: string) {
    await this.assertFamilyMember(familyId, currentUserId);
    const { count } = await this.prisma.caregiverInvitation.updateMany({
      where: { id: invitationId, familyId, revokedAt: null, acceptedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('ההזמנה לא נמצאה');
    return { success: true };
  }

  /**
   * Every baby this user cares for, across families, with the latest log —
   * the caregiver's home list. Empty for a regular user, which is how the
   * client knows to keep the mode switch hidden until an invitation lands.
   */
  async myBabies(userId: string) {
    const accesses = await this.prisma.caregiverAccess.findMany({
      where: { userId, revokedAt: null },
      orderBy: { createdAt: 'asc' },
      include: {
        babyProfile: true,
        family: { select: { name: true } },
      },
    });
    const babies = await Promise.all(
      accesses.map(async (access) => {
        const lastLog = await this.prisma.babyLog.findFirst({
          where: { babyProfileId: access.babyProfileId },
          orderBy: { occurredAt: 'desc' },
        });
        return {
          accessId: access.id,
          familyId: access.familyId,
          familyName: access.family.name,
          baby: access.babyProfile,
          lastLog,
        };
      }),
    );
    return { data: babies };
  }

  /** The access row is the only door: no row, no baby — whatever the id. */
  private async assertAccess(userId: string, babyProfileId: string) {
    const access = await this.prisma.caregiverAccess.findFirst({
      where: { userId, babyProfileId, revokedAt: null },
    });
    if (!access) throw new ForbiddenException('אין גישה לתינוק הזה');
    return access;
  }

  async getLogs(userId: string, babyProfileId: string, query: PageQueryDto = {}) {
    const access = await this.assertAccess(userId, babyProfileId);
    return this.baby.getLogs(access.familyId, query, babyProfileId);
  }

  async createLog(userId: string, babyProfileId: string, dto: CreateBabyLogDto) {
    const access = await this.assertAccess(userId, babyProfileId);
    return this.baby.createLog(access.familyId, userId, { ...dto, babyProfileId });
  }
}
