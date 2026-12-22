import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CategoryKind, FamilyCategories } from './category.types';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../mail/mail.service';
import { CreateInvitationDto, UpdateFamilyDto, UpdateMemberRoleDto } from './dto';
import {
  FAMILIES_MESSAGES,
  MAX_CATEGORY_LENGTH,
  MAX_CUSTOM_CATEGORIES_PER_KIND,
} from './families.constants';
import {
  emptyCategories,
  hasCategory,
  normalizeCategoryName,
  readCategories,
  withCategory,
} from './family-categories';
import { FamilyInvitations } from './family-invitations';
import { compareMembers, toMember } from './family-members';
import { normalizeFamilyName, normalizeTimeZone } from './family-validation';
import { RealtimeGateway } from '../realtime/realtime.gateway';

/**
 * Families, their members and custom categories.
 *
 * The pieces live beside this file: constants and texts in
 * `families.constants.ts`, category lists in `family-categories.ts`,
 * member shaping in `family-members.ts`, settings validation in
 * `family-validation.ts` and invitations in `family-invitations.ts`.
 * This class keeps the queries and the public API the controller and
 * tests use.
 */
@Injectable()
export class FamiliesService {
  private readonly logger = new Logger(FamiliesService.name);

  private readonly invitations: FamilyInvitations;

  constructor(
    private readonly prisma: PrismaService,
    mail: MailService,
    @Optional() private readonly realtime?: RealtimeGateway,
  ) {
    this.invitations = new FamilyInvitations(prisma, mail, this.logger, (familyId, userId, message) =>
      this.assertOwner(familyId, userId, message)
    );
  }

  async getUserFamilies(userId: string) {
    const memberships = await this.prisma.familyMembership.findMany({
      where: { userId },
      orderBy: { joinedAt: 'asc' },
      include: { family: true },
    });

    return {
      data: memberships.map((membership) => ({
        id: membership.family.id,
        name: membership.family.name,
        role: membership.role,
        defaultCurrency: membership.family.defaultCurrency,
        timezone: membership.family.timezone,
      })),
    };
  }

  async createFamily(userId: string, name: string) {
    const family = await this.prisma.family.create({ data: { name } });

    try {
      await this.prisma.familyMembership.create({
        data: { familyId: family.id, userId, role: 'OWNER' },
      });
    } catch (error) {
      // Best-effort rollback so we do not leave an orphaned family behind.
      await this.prisma.family.delete({ where: { id: family.id } }).catch(() => undefined);
      throw error;
    }

    return { data: family };
  }

  async getCurrentFamily(familyId?: string) {
    if (!familyId) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }

    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }

    const memberCount = await this.prisma.familyMembership.count({ where: { familyId } });

    return {
      data: {
        id: family.id,
        name: family.name,
        defaultCurrency: family.defaultCurrency,
        defaultLocale: family.defaultLocale,
        timezone: family.timezone,
        memberCount,
      },
    };
  }

  async updateCurrentFamily(familyId: string, userId: string, dto: UpdateFamilyDto) {
    await this.assertOwner(familyId, userId, FAMILIES_MESSAGES.ownerOnlyEdit);

    const data: Prisma.FamilyUpdateInput = {};

    if (dto.name !== undefined) {
      const name = normalizeFamilyName(dto.name);
      if (!name) {
        throw new BadRequestException(FAMILIES_MESSAGES.familyNameLength);
      }
      data.name = name;
    }

    if (dto.timezone !== undefined) {
      const timezone = normalizeTimeZone(dto.timezone);
      if (!timezone) {
        throw new BadRequestException(FAMILIES_MESSAGES.invalidTimeZone);
      }
      data.timezone = timezone;
    }

    if (dto.defaultLocale !== undefined) {
      data.defaultLocale = dto.defaultLocale;
    }

    if (dto.defaultCurrency !== undefined) {
      data.defaultCurrency = dto.defaultCurrency;
    }

    if (Object.keys(data).length > 0) {
      await this.prisma.family.update({ where: { id: familyId }, data });
    }

    return this.getCurrentFamily(familyId);
  }

  async getCustomCategories(familyId?: string) {
    if (!familyId) {
      return { data: emptyCategories() };
    }

    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { customCategories: true },
    });
    if (!family) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }

    return { data: readCategories(family.customCategories) };
  }

  async addCustomCategory(familyId: string | undefined, kind: CategoryKind, rawName: string) {
    if (!familyId) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }

    const name = normalizeCategoryName(rawName);
    if (!name) {
      throw new BadRequestException(FAMILIES_MESSAGES.categoryNameRequired);
    }
    if (name.length > MAX_CATEGORY_LENGTH) {
      throw new BadRequestException(FAMILIES_MESSAGES.categoryNameTooLong);
    }

    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { customCategories: true },
    });
    if (!family) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }

    const categories = readCategories(family.customCategories);
    if (hasCategory(categories, kind, name)) {
      return { data: categories };
    }
    if (categories[kind].length >= MAX_CUSTOM_CATEGORIES_PER_KIND) {
      throw new BadRequestException(FAMILIES_MESSAGES.noRoomForCategories);
    }

    const next: FamilyCategories = withCategory(categories, kind, name);
    await this.prisma.family.update({
      where: { id: familyId },
      data: { customCategories: next as unknown as Prisma.InputJsonValue },
    });

    return { data: next };
  }

  async getMembers(familyId: string, currentUserId: string) {
    if (!familyId) {
      return { data: [] };
    }

    const memberships = await this.prisma.familyMembership.findMany({
      where: { familyId },
      include: { user: { select: { displayName: true, email: true } } },
    });

    const members = memberships
      .map((membership) => toMember(membership, currentUserId))
      .sort(compareMembers);

    return { data: members };
  }

  /**
   * Changes a member's permission role. Owner only, and the family must
   * always keep at least one owner: demoting the last owner is refused,
   * which also covers an owner demoting themselves with nobody to take over.
   */
  async updateMemberRole(
    familyId: string,
    currentUserId: string,
    targetUserId: string,
    dto: UpdateMemberRoleDto
  ) {
    if (!familyId) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }
    await this.assertOwner(familyId, currentUserId, FAMILIES_MESSAGES.ownerOnlyRoles);

    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId: targetUserId },
      include: { user: { select: { displayName: true, email: true } } },
    });
    if (!membership) {
      throw new NotFoundException(FAMILIES_MESSAGES.memberNotFound);
    }

    if (membership.role !== dto.role) {
      if (membership.role === 'OWNER' && dto.role === 'MEMBER') {
        const ownerCount = await this.prisma.familyMembership.count({
          where: { familyId, role: 'OWNER' },
        });
        if (ownerCount <= 1) {
          throw new ConflictException(FAMILIES_MESSAGES.lastOwnerDemote);
        }
      }

      await this.prisma.familyMembership.update({
        where: { familyId_userId: { familyId, userId: targetUserId } },
        data: { role: dto.role },
      });
    }

    return { data: toMember(membership, currentUserId, dto.role) };
  }

  /**
   * Removes a member from the family. Owner only. The member's data stays:
   * tasks, expenses and the rest reference the user, not the membership, so
   * deleting the membership only revokes access. Their sessions pointing at
   * this family are detached so the old session cannot keep reading it.
   */
  async removeMember(familyId: string, currentUserId: string, targetUserId: string) {
    if (!familyId) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }
    await this.assertOwner(familyId, currentUserId, FAMILIES_MESSAGES.ownerOnlyRemove);

    await this.deleteMembership(familyId, targetUserId);
    return { success: true };
  }

  /**
   * Leaves the current family. Any member may leave, except the last owner:
   * the family must keep an owner, so they have to promote someone first.
   */
  async leaveFamily(familyId: string, currentUserId: string) {
    if (!familyId) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }

    await this.deleteMembership(familyId, currentUserId);
    return { success: true };
  }

  private async deleteMembership(familyId: string, targetUserId: string) {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId: targetUserId },
      select: { role: true },
    });
    if (!membership) {
      throw new NotFoundException(FAMILIES_MESSAGES.memberNotFound);
    }

    if (membership.role === 'OWNER') {
      const ownerCount = await this.prisma.familyMembership.count({
        where: { familyId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new ConflictException(FAMILIES_MESSAGES.lastOwnerRemove);
      }
    }

    await this.prisma.$transaction([
      this.prisma.familyMembership.delete({
        where: { familyId_userId: { familyId, userId: targetUserId } },
      }),
      // Detach the member's sessions from this family: the auth middleware
      // trusts the session's familyId, so without this a removed member
      // would keep access until the session expires.
      this.prisma.session.updateMany({
        where: { userId: targetUserId, familyId },
        data: { familyId: null },
      }),
      // Agent access minted under this membership ends with it.
      this.prisma.apiToken.updateMany({
        where: { userId: targetUserId, familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.oAuthRefreshToken.updateMany({
        where: { userId: targetUserId, familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    // Detaching the session is not enough on its own: a socket that is
    // already connected stays in the family room and would keep receiving
    // live events until it reconnects. Evict it now.
    await this.realtime?.evictUserFromFamily(targetUserId, familyId);
  }

  async getInvitations(familyId: string) {
    return this.invitations.getInvitations(familyId);
  }

  async createInvitation(familyId: string, currentUserId: string, dto: CreateInvitationDto) {
    return this.invitations.createInvitation(familyId, currentUserId, dto);
  }

  async createQrInvitation(familyId: string, currentUserId: string) {
    return this.invitations.createQrInvitation(familyId, currentUserId);
  }

  /**
   * What an invitation link opens: the family name and the invited address,
   * without requiring a session. No token hash and no member data goes out.
   */
  async previewInvitation(token: string) {
    return this.invitations.previewInvitation(token);
  }

  async revokeInvitation(familyId: string, currentUserId: string, invitationId: string) {
    return this.invitations.revokeInvitation(familyId, currentUserId, invitationId);
  }

  async acceptInvitation(userId: string, token: string, sessionToken?: string) {
    return this.invitations.acceptInvitation(userId, token, sessionToken);
  }

  async getFamilyById(familyId: string) {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) {
      throw new NotFoundException(FAMILIES_MESSAGES.familyNotFound);
    }
    return family;
  }

  private async assertOwner(familyId: string, userId: string, message: string) {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { role: true },
    });

    if (!membership || membership.role !== 'OWNER') {
      throw new ForbiddenException(message);
    }
  }
}
