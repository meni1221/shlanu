import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { AnalyticsEventName } from './analytics-events';

/** UTC midnight of the given moment: counts are bucketed by calendar day. */
export const analyticsDay = (at: Date): Date =>
  new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Adds one to today's anonymous counter for this page. Nothing else is kept. */
  async record(name: AnalyticsEventName): Promise<void> {
    const day = analyticsDay(new Date());
    await this.prisma.analyticsDailyCount.upsert({
      where: { day_name: { day, name } },
      create: { day, name, count: 1 },
      update: { count: { increment: 1 } },
    });
  }

  /** Daily totals per page for the last `days` days, newest day first. */
  async summary(days = 30) {
    const since = analyticsDay(new Date(Date.now() - (days - 1) * 86_400_000));
    const rows = await this.prisma.analyticsDailyCount.findMany({
      where: { day: { gte: since } },
      orderBy: [{ day: 'desc' }, { name: 'asc' }],
    });

    return {
      days,
      rows: rows.map((row) => ({
        day: row.day.toISOString().slice(0, 10),
        name: row.name,
        count: row.count,
      })),
    };
  }
  async mcpStats() {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 86_400_000);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const monthAgo = new Date(now.getTime() - 30 * 86_400_000);
    const activeToken = { revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
    const [
      registeredUsers,
      newUsersLast24Hours,
      newUsersLast7Days,
      sessionUsers7Days,
      sessionUsers30Days,
      totalFamilies,
      familyMemberships,
      membershipsByFamily,
      pendingInvitations,
      acceptedInvitations,
      tasksTotal,
      tasksCompleted,
      shoppingItemsTotal,
      shoppingItemsBought,
      calendarEventsTotal,
      expensesTotal,
      babyProfilesTotal,
      babyLogsTotal,
      notificationsTotal,
      pushSubscriptionsTotal,
      pushUsers,
      googleCalendarConnections,
      googleCalendarUsers,
      activeTokens,
      tokenUsers,
      usedTokenUsers,
      oauthUsers,
      activeOauthUsers,
      usersByCountry,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: dayAgo } } }),
      this.prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      this.prisma.session.groupBy({ by: ['userId'], where: { createdAt: { gte: weekAgo } } }),
      this.prisma.session.groupBy({ by: ['userId'], where: { createdAt: { gte: monthAgo } } }),
      this.prisma.family.count(),
      this.prisma.familyMembership.count(),
      this.prisma.familyMembership.groupBy({ by: ['familyId'], _count: { _all: true } }),
      this.prisma.familyInvitation.count({
        where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
      }),
      this.prisma.familyInvitation.count({ where: { acceptedAt: { not: null } } }),
      this.prisma.task.count(),
      this.prisma.task.count({ where: { status: 'COMPLETED' } }),
      this.prisma.shoppingItem.count(),
      this.prisma.shoppingItem.count({ where: { isBought: true } }),
      this.prisma.calendarEvent.count(),
      this.prisma.expense.count(),
      this.prisma.babyProfile.count(),
      this.prisma.babyLog.count(),
      this.prisma.notification.count(),
      this.prisma.pushSubscription.count(),
      this.prisma.pushSubscription.groupBy({ by: ['userId'] }),
      this.prisma.googleCalendarConnection.count(),
      this.prisma.googleCalendarConnection.groupBy({
        by: ['connectedByUserId'],
        where: { connectedByUserId: { not: null } },
      }),
      this.prisma.apiToken.count({ where: activeToken }),
      this.prisma.apiToken.groupBy({ by: ['userId'], where: activeToken }),
      this.prisma.apiToken.groupBy({
        by: ['userId'],
        where: { ...activeToken, lastUsedAt: { not: null } },
      }),
      this.prisma.oAuthRefreshToken.groupBy({ by: ['userId'] }),
      this.prisma.oAuthRefreshToken.groupBy({
        by: ['userId'],
        where: { revokedAt: null, rotatedAt: null, expiresAt: { gt: now } },
      }),
      this.prisma.user.groupBy({ by: ['countryCode'], _count: { _all: true } }),
    ]);

    return {
      registeredUsers,
      newUsersLast24Hours,
      newUsersLast7Days,
      usersWithSessionLast7Days: sessionUsers7Days.length,
      usersWithSessionLast30Days: sessionUsers30Days.length,
      totalFamilies,
      familiesWithMultipleMembers: membershipsByFamily.filter((row) => row._count._all >= 2)
        .length,
      familyMemberships,
      averageFamilyMembers:
        totalFamilies === 0 ? 0 : Math.round((familyMemberships / totalFamilies) * 100) / 100,
      pendingInvitations,
      acceptedInvitations,
      tasksTotal,
      tasksCompleted,
      shoppingItemsTotal,
      shoppingItemsBought,
      calendarEventsTotal,
      expensesTotal,
      babyProfilesTotal,
      babyLogsTotal,
      notificationsTotal,
      pushSubscriptionsTotal,
      usersWithPushSubscription: pushUsers.length,
      googleCalendarConnections,
      familiesWithGoogleCalendar: googleCalendarConnections,
      usersWhoConnectedGoogleCalendar: googleCalendarUsers.length,
      activeTokens,
      usersWithToken: tokenUsers.length,
      usersWhoUsedToken: usedTokenUsers.length,
      usersWithOauth: oauthUsers.length,
      usersWithActiveOauth: activeOauthUsers.length,
      // Operator-only (this endpoint is secret-guarded and the public
      // /stats.json allowlist does not carry it): coarse country counts,
      // derived from the device timezone at sign-up or first sign-in.
      // Accounts from before the field existed read as 'unknown' until
      // their next sign-in. Counts only, never per-user rows.
      usersByCountry: usersByCountry
        .map((row) => ({ countryCode: row.countryCode ?? 'unknown', users: row._count._all }))
        .sort((a, b) => b.users - a.users || a.countryCode.localeCompare(b.countryCode)),
    };
  }

  async users() {
    const now = new Date();
    const activeToken = { revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
    const [users, tokenUsers, googleCalendarUsers] = await Promise.all([
      this.prisma.user.findMany({
        select: {
          id: true,
          displayName: true,
          createdAt: true,
          _count: { select: { memberships: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.apiToken.groupBy({ by: ['userId'], where: activeToken }),
      this.prisma.googleCalendarConnection.groupBy({
        by: ['connectedByUserId'],
        where: { connectedByUserId: { not: null } },
      }),
    ]);
    const withToken = new Set(tokenUsers.map((row) => row.userId));
    const withGoogleCalendar = new Set(googleCalendarUsers.map((row) => row.connectedByUserId));

    return {
      users: users.map((user) => ({
        displayName: user.displayName,
        createdAt: user.createdAt.toISOString(),
        familyCount: user._count.memberships,
        hasActiveMcpToken: withToken.has(user.id),
        googleCalendarConnected: withGoogleCalendar.has(user.id),
      })),
    };
  }
}
