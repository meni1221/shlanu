import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { hashToken, sessionStore } from '../auth/session.store';
import { MailService } from '../../mail/mail.service';
import { invitationMessage } from '../../mail/messages';
import { CreateInvitationDto } from './dto';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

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
