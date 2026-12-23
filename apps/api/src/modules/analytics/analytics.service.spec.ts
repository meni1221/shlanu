import { describe, expect, it, vi } from 'vitest';
import { AnalyticsService, analyticsDay } from './analytics.service';
import type { PrismaService } from '../../database/prisma.service';

const makeService = () => {
  const upsert = vi.fn().mockResolvedValue({});
  const findMany = vi.fn().mockResolvedValue([
    { day: new Date('2026-12-18T00:00:00Z'), name: 'page_landing', count: 7 },
  ]);
  const prisma = {
    user: { count: vi.fn().mockResolvedValue(34) },
    analyticsDailyCount: { upsert, findMany },
    apiToken: {
      count: vi.fn().mockResolvedValue(3),
      groupBy: vi
        .fn()
        .mockResolvedValueOnce([{ userId: 'a' }, { userId: 'b' }])
        .mockResolvedValueOnce([{ userId: 'a' }]),
    },
    oAuthRefreshToken: {
      groupBy: vi
        .fn()
        .mockResolvedValueOnce([{ userId: 'a' }, { userId: 'c' }])
        .mockResolvedValueOnce([{ userId: 'c' }]),
    },
  } as unknown as PrismaService;
  return { service: new AnalyticsService(prisma), upsert, findMany };
};

describe('analyticsDay', () => {
  it('buckets by UTC calendar day', () => {
    expect(analyticsDay(new Date('2026-12-18T23:30:00Z')).toISOString()).toBe(
      '2026-12-18T00:00:00.000Z',
    );
  });
});

describe('AnalyticsService', () => {
  it('increments only the day and page counter, storing nothing about the visitor', async () => {
    const { service, upsert } = makeService();

    await service.record('page_landing');

    expect(upsert).toHaveBeenCalledWith({
      where: { day_name: { day: expect.any(Date), name: 'page_landing' } },
      create: { day: expect.any(Date), name: 'page_landing', count: 1 },
      update: { count: { increment: 1 } },
    });
  });

  it('summarizes daily totals with plain dates', async () => {
    const { service } = makeService();

    await expect(service.summary()).resolves.toEqual({
      days: 30,
      rows: [{ day: '2026-12-18', name: 'page_landing', count: 7 }],
    });
  });
  it('returns aggregate MCP counts only', async () => {
    const { service } = makeService();

    await expect(service.mcpStats()).resolves.toEqual({
      registeredUsers: 34,
      activeTokens: 3,
      usersWithToken: 2,
      usersWhoUsedToken: 1,
      usersWithOauth: 2,
      usersWithActiveOauth: 1,
    });
  });
});
