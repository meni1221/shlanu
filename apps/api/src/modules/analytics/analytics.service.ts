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
    const activeToken = { revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
    const [registeredUsers, activeTokens, tokenUsers, usedTokenUsers, oauthUsers, activeOauthUsers] =
      await Promise.all([
        this.prisma.user.count(),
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
      ]);

    return {
      registeredUsers,
      activeTokens,
      usersWithToken: tokenUsers.length,
      usersWhoUsedToken: usedTokenUsers.length,
      usersWithOauth: oauthUsers.length,
      usersWithActiveOauth: activeOauthUsers.length,
    };
  }
}
