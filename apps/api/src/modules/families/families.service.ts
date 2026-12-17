import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import type { CategoryKind, FamilyCategories } from './category.types';
import { PrismaService } from '../../database/prisma.service';
import { hashToken, sessionStore } from '../auth/session.store';
import { MailService } from '../../mail/mail.service';
import { invitationMessage } from '../../mail/messages';
import { CreateInvitationDto, UpdateFamilyDto, UpdateMemberRoleDto } from './dto';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const CATEGORY_KINDS: CategoryKind[] = ['task', 'event', 'expense'];
const MAX_CUSTOM_CATEGORIES_PER_KIND = 30;
const MAX_CATEGORY_LENGTH = 30;

const emptyCategories = (): FamilyCategories => ({ task: [], event: [], expense: [] });

/** Turns whatever is stored in the JSON column into clean, deduplicated lists. */
const readCategories = (value: unknown): FamilyCategories => {
  const categories = emptyCategories();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return categories;

  const record = value as Record<string, unknown>;
  for (const kind of CATEGORY_KINDS) {
    const stored = record[kind];
    if (!Array.isArray(stored)) continue;

    const seen = new Set<string>();
    for (const entry of stored) {
      if (typeof entry !== 'string') continue;
      const name = entry.replace(/\s+/g, ' ').trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      categories[kind].push(name);
    }
  }
  return categories;
};

@Injectable()
export class FamiliesService {
  private readonly logger = new Logger(FamiliesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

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
      throw new NotFoundException('משפחה לא נמצאה');
    }

    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) {
      throw new NotFoundException('משפחה לא נמצאה');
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
    await this.assertOwner(familyId, userId, 'רק בעל/ת המשפחה יכול/ה לערוך את המשפחה');

    const data: Prisma.FamilyUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name.replace(/\s+/g, ' ').trim();
      if (name.length < 2 || name.length > 60) {
        throw new BadRequestException('שם המשפחה חייב להכיל בין 2 ל-60 תווים');
      }
      data.name = name;
    }

    if (dto.timezone !== undefined) {
      const timezone = dto.timezone.trim();
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: timezone });
      } catch {
        throw new BadRequestException('אזור זמן לא תקין');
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
      throw new NotFoundException('משפחה לא נמצאה');
    }

    return { data: readCategories(family.customCategories) };
  }

  async addCustomCategory(familyId: string | undefined, kind: CategoryKind, rawName: string) {
    if (!familyId) {
      throw new NotFoundException('משפחה לא נמצאה');
    }

    const name = rawName.replace(/\s+/g, ' ').trim();
    if (!name) {
      throw new BadRequestException('נדרש שם לקטגוריה');
    }
    if (name.length > MAX_CATEGORY_LENGTH) {
      throw new BadRequestException(`שם הקטגוריה יכול להכיל עד ${MAX_CATEGORY_LENGTH} תווים`);
    }

    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { customCategories: true },
    });
    if (!family) {
      throw new NotFoundException('משפחה לא נמצאה');
    }

    const categories = readCategories(family.customCategories);
    const existing = categories[kind].find(
      (category) => category.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      return { data: categories };
    }
    if (categories[kind].length >= MAX_CUSTOM_CATEGORIES_PER_KIND) {
      throw new BadRequestException('אין מקום לקטגוריות נוספות');
    }

    const next: FamilyCategories = { ...categories, [kind]: [...categories[kind], name] };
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
      .map((membership) => ({
        id: membership.userId,
        displayName: membership.user.displayName,
        email: membership.user.email,
        role: membership.role,
        joinedAt: membership.joinedAt,
        isYou: membership.userId === currentUserId,
      }))
      .sort((a, b) => {
        const ownerDiff = (a.role === 'OWNER' ? 0 : 1) - (b.role === 'OWNER' ? 0 : 1);
        if (ownerDiff !== 0) return ownerDiff;
        return a.joinedAt.getTime() - b.joinedAt.getTime();
      });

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
      throw new NotFoundException('משפחה לא נמצאה');
    }
    await this.assertOwner(familyId, currentUserId, 'רק בעל/ת המשפחה יכול/ה לשנות תפקידים');

    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId: targetUserId },
      include: { user: { select: { displayName: true, email: true } } },
    });
    if (!membership) {
      throw new NotFoundException('החבר/ה לא נמצא/ה במשפחה');
    }

    if (membership.role !== dto.role) {
      if (membership.role === 'OWNER' && dto.role === 'MEMBER') {
        const ownerCount = await this.prisma.familyMembership.count({
          where: { familyId, role: 'OWNER' },
        });
        if (ownerCount <= 1) {
          throw new ConflictException(
            'אי אפשר להוריד את בעל/ת המשפחה האחרון/ה — המשפחה חייבת בעלים אחד לפחות'
          );
        }
      }

      await this.prisma.familyMembership.update({
        where: { familyId_userId: { familyId, userId: targetUserId } },
        data: { role: dto.role },
      });
    }

    return {
      data: {
        id: membership.userId,
        displayName: membership.user.displayName,
        email: membership.user.email,
        role: dto.role,
        joinedAt: membership.joinedAt,
        isYou: membership.userId === currentUserId,
      },
    };
  }

  /**
   * Removes a member from the family. Owner only. The member's data stays:
   * tasks, expenses and the rest reference the user, not the membership, so
   * deleting the membership only revokes access. Their sessions pointing at
   * this family are detached so the old session cannot keep reading it.
   */
  async removeMember(familyId: string, currentUserId: string, targetUserId: string) {
    if (!familyId) {
      throw new NotFoundException('משפחה לא נמצאה');
    }
    await this.assertOwner(familyId, currentUserId, 'רק בעל/ת המשפחה יכול/ה להסיר חברים');

    await this.deleteMembership(familyId, targetUserId);
    return { success: true };
  }

  /**
   * Leaves the current family. Any member may leave, except the last owner:
   * the family must keep an owner, so they have to promote someone first
   * (or delete the family account-side).
   */
  async leaveFamily(familyId: string, currentUserId: string) {
    if (!familyId) {
      throw new NotFoundException('משפחה לא נמצאה');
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
      throw new NotFoundException('החבר/ה לא נמצא/ה במשפחה');
    }

    if (membership.role === 'OWNER') {
      const ownerCount = await this.prisma.familyMembership.count({
        where: { familyId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new ConflictException(
          'אי אפשר להסיר את בעל/ת המשפחה האחרון/ה — קודם צריך למנות בעלים נוסף/ת'
        );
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
    ]);
  }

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
        role: invitation.role,
        status: invitation.acceptedAt
          ? 'ACCEPTED'
          : invitation.expiresAt.getTime() < now
            ? 'EXPIRED'
            : 'PENDING',
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      })),
    };
  }

  async createInvitation(familyId: string, currentUserId: string, dto: CreateInvitationDto) {
    await this.assertOwner(familyId, currentUserId, 'רק בעל/ת המשפחה יכול/ה להזמין');

    const email = dto.email.toLowerCase().trim();

    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const alreadyMember = await this.prisma.familyMembership.findFirst({
        where: { familyId, userId: existingUser.id },
        select: { id: true },
      });
      if (alreadyMember) {
        throw new ConflictException('המשתמש/ת כבר חבר/ה במשפחה');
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
      throw new ConflictException('כבר קיימת הזמנה ממתינה לכתובת זו');
    }

    const rawToken = randomBytes(32).toString('hex');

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

    const inviteUrl = `${this.frontendUrl()}/invite/${rawToken}`;

    const [family, inviter] = await Promise.all([
      this.prisma.family.findUnique({ where: { id: familyId }, select: { name: true } }),
      this.prisma.user.findUnique({ where: { id: currentUserId }, select: { displayName: true } }),
    ]);

    const emailSent = await this.mail.send(
      invitation.email,
      invitationMessage({
        familyName: family?.name ?? 'המשפחה',
        inviterName: inviter?.displayName ?? 'בן/בת המשפחה',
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
   * What an invitation link opens: the family name and the invited address,
   * without requiring a session. No token hash and no member data goes out.
   */
  async previewInvitation(token: string) {
    if (!token) {
      throw new BadRequestException('קישור ההזמנה חסר');
    }

    const invitation = await this.prisma.familyInvitation.findFirst({
      where: { tokenHash: hashToken(token), revokedAt: null },
    });

    if (!invitation) {
      throw new NotFoundException('ההזמנה אינה תקפה');
    }

    const family = await this.prisma.family.findUnique({
      where: { id: invitation.familyId },
      select: { name: true },
    });
    const now = Date.now();

    return {
      data: {
        email: invitation.email,
        familyName: family?.name ?? 'המשפחה',
        role: invitation.role,
        status: invitation.acceptedAt
          ? 'ACCEPTED'
          : invitation.expiresAt.getTime() < now
            ? 'EXPIRED'
            : 'PENDING',
        expiresAt: invitation.expiresAt,
      },
    };
  }

  async revokeInvitation(familyId: string, currentUserId: string, invitationId: string) {
    await this.assertOwner(familyId, currentUserId, 'רק בעל/ת המשפחה יכול/ה לבטל הזמנה');

    const { count } = await this.prisma.familyInvitation.updateMany({
      where: { id: invitationId, familyId },
      data: { revokedAt: new Date() },
    });

    if (count === 0) {
      throw new NotFoundException('ההזמנה לא נמצאה');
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
      throw new NotFoundException('ההזמנה אינה תקפה');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('משתמש לא נמצא');
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new ForbiddenException('ההזמנה נשלחה לכתובת אחרת');
    }

    const familyId = invitation.familyId;

    const existingMembership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { id: true },
    });
    if (!existingMembership) {
      await this.prisma.familyMembership.create({
        data: { familyId, userId, role: invitation.role },
      });
    }

    await this.prisma.familyInvitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });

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

  async getFamilyById(familyId: string) {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) {
      throw new NotFoundException('משפחה לא נמצאה');
    }
    return family;
  }

  private frontendUrl(): string {
    return (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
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
