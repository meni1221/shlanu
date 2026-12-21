import { Injectable, NotFoundException, Optional, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../database/prisma.service';
import { withNotificationDefaults } from '../../database/notification-prefs';
import { sessionStore } from '../auth/session.store';
import { RealtimeGateway } from '../realtime/realtime.gateway';

/**
 * The two rights every account needs: take your data with you, and leave.
 *
 * Both are scoped to the family the session is currently looking at, which is
 * what the person sees in the app.
 */
@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: RealtimeGateway
  ) {}

  /**
   * Everything the account holds, as one document.
   *
   * No password hash and no session tokens: an export is a copy of the data,
   * not a copy of the credentials.
   */
  async export(userId: string, familyId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('משתמש לא נמצא');
    }

    const [family, memberships, tasks, events, budgets, expenses, babyProfiles, babyLogs, notifications] =
      await Promise.all([
        this.prisma.family.findUnique({ where: { id: familyId } }),
        this.prisma.familyMembership.findMany({
          where: { familyId },
          include: { user: { select: { displayName: true, email: true } } },
        }),
        this.prisma.task.findMany({ where: { familyId } }),
        this.prisma.calendarEvent.findMany({ where: { familyId } }),
        this.prisma.budget.findMany({ where: { familyId } }),
        this.prisma.expense.findMany({ where: { familyId } }),
        this.prisma.babyProfile.findMany({ where: { familyId } }),
        this.prisma.babyLog.findMany({ where: { familyId } }),
        this.prisma.notification.findMany({ where: { familyId, recipientUserId: userId } }),
      ]);

    return {
      generatedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        preferredLocale: user.preferredLocale,
        timezone: user.timezone,
        notificationPreferences: withNotificationDefaults(user.notificationPreferences),
        createdAt: user.createdAt,
      },
      family: family
        ? {
            id: family.id,
            name: family.name,
            defaultCurrency: family.defaultCurrency,
            timezone: family.timezone,
          }
        : null,
      members: memberships.map((member) => ({
        userId: member.userId,
        displayName: member.user.displayName,
        email: member.user.email,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
      data: { tasks, events, budgets, expenses, babyProfiles, babyLogs, notifications },
    };
  }

  /**
   * Closes the account.
   *
   * Membership is what is deleted, not the family: the other people in it keep
   * their data. An owner who is not alone hands ownership to the member who
   * joined first, because a family with no owner cannot be managed. A family
   * whose only member is this account existed for this account, so it is
   * deleted with it — and that is the one case where family data is destroyed.
   */
  async deleteAccount(userId: string, password: string): Promise<{ success: true }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('משתמש לא נמצא');
    }

    const valid = user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!valid) {
      throw new UnauthorizedException('הסיסמה שגויה');
    }

    const memberships = await this.prisma.familyMembership.findMany({ where: { userId } });

    for (const membership of memberships) {
      if (membership.role !== 'OWNER') continue;

      const successor = await this.prisma.familyMembership.findFirst({
        where: { familyId: membership.familyId, userId: { not: userId } },
        orderBy: { joinedAt: 'asc' },
        select: { id: true },
      });

      if (successor) {
        await this.prisma.familyMembership.update({
          where: { id: successor.id },
          data: { role: 'OWNER' },
        });
      } else {
        await this.purgeFamily(membership.familyId);
      }
    }

    await this.prisma.$transaction([
      this.prisma.familyMembership.deleteMany({ where: { userId } }),
      this.prisma.notification.deleteMany({ where: { recipientUserId: userId } }),
      this.prisma.passwordResetToken.deleteMany({ where: { userId } }),
      // A task assigned to somebody who left has no one to be assigned to.
      this.prisma.task.updateMany({
        where: { assigneeUserId: userId },
        data: { assigneeUserId: null },
      }),
      this.prisma.user.delete({ where: { id: userId } }),
    ]);

    await sessionStore.deleteForUser(userId);
    await this.realtime?.disconnectUserSockets(userId);

    return { success: true };
  }

  /**
   * Deletes the family and everything that points at it. The schema declares
   * the cascades, so one delete is enough — and it cannot leave half a family
   * behind the way a sequence of collection deletes could.
   */
  private async purgeFamily(familyId: string): Promise<void> {
    await this.prisma.family.delete({ where: { id: familyId } });
  }
}
