import { describe, expect, it, vi } from 'vitest';
import { AnalyticsService, analyticsDay } from './analytics.service';
import type { PrismaService } from '../../database/prisma.service';

const makeService = () => {
  const upsert = vi.fn().mockResolvedValue({});
  const findMany = vi.fn().mockResolvedValue([
    { day: new Date('2026-12-18T00:00:00Z'), name: 'page_landing', count: 7 },
  ]);
  const prisma = {
    user: {
      count: vi
        .fn()
        .mockResolvedValueOnce(34)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(5),
      groupBy: vi.fn().mockResolvedValue([
        { countryCode: 'IL', _count: { _all: 30 } },
        { countryCode: null, _count: { _all: 3 } },
        { countryCode: 'BR', _count: { _all: 1 } },
      ]),
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'a',
          displayName: 'First User',
          createdAt: new Date('2026-12-01T10:00:00Z'),
          _count: { memberships: 1 },
        },
        {
          id: 'b',
          displayName: 'Second User',
          createdAt: new Date('2026-12-20T10:00:00Z'),
          _count: { memberships: 2 },
        },
      ]),
    },
    session: {
      groupBy: vi
        .fn()
        .mockResolvedValueOnce([{ userId: 'a' }, { userId: 'b' }])
        .mockResolvedValueOnce([{ userId: 'a' }, { userId: 'b' }, { userId: 'c' }]),
    },
    family: { count: vi.fn().mockResolvedValue(20) },
    familyMembership: {
      count: vi.fn().mockResolvedValue(31),
      groupBy: vi.fn().mockResolvedValue([
        { familyId: 'f1', _count: { _all: 2 } },
        { familyId: 'f2', _count: { _all: 1 } },
        { familyId: 'f3', _count: { _all: 3 } },
      ]),
    },
    familyInvitation: {
      count: vi.fn().mockResolvedValueOnce(4).mockResolvedValueOnce(9),
    },
    task: { count: vi.fn().mockResolvedValueOnce(100).mockResolvedValueOnce(40) },
    shoppingItem: { count: vi.fn().mockResolvedValueOnce(50).mockResolvedValueOnce(30) },
    calendarEvent: { count: vi.fn().mockResolvedValue(25) },
    expense: { count: vi.fn().mockResolvedValue(60) },
    babyProfile: { count: vi.fn().mockResolvedValue(10) },
    babyLog: { count: vi.fn().mockResolvedValue(200) },
    notification: { count: vi.fn().mockResolvedValue(80) },
    pushSubscription: {
      count: vi.fn().mockResolvedValue(15),
      groupBy: vi.fn().mockResolvedValue([{ userId: 'a' }, { userId: 'b' }]),
    },
    googleCalendarConnection: {
      count: vi.fn().mockResolvedValue(6),
      groupBy: vi.fn().mockResolvedValue([{ connectedByUserId: 'a' }]),
    },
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
  it('returns aggregate counts only', async () => {
    const { service } = makeService();

    await expect(service.mcpStats()).resolves.toEqual({
      registeredUsers: 34,
      newUsersLast24Hours: 2,
      newUsersLast7Days: 5,
      usersWithSessionLast7Days: 2,
      usersWithSessionLast30Days: 3,
      totalFamilies: 20,
      familiesWithMultipleMembers: 2,
      familyMemberships: 31,
      averageFamilyMembers: 1.55,
      pendingInvitations: 4,
      acceptedInvitations: 9,
      tasksTotal: 100,
      tasksCompleted: 40,
      shoppingItemsTotal: 50,
      shoppingItemsBought: 30,
      calendarEventsTotal: 25,
      expensesTotal: 60,
      babyProfilesTotal: 10,
      babyLogsTotal: 200,
      notificationsTotal: 80,
      pushSubscriptionsTotal: 15,
      usersWithPushSubscription: 2,
      googleCalendarConnections: 6,
      familiesWithGoogleCalendar: 6,
      usersWhoConnectedGoogleCalendar: 1,
      activeTokens: 3,
      usersWithToken: 2,
      usersWhoUsedToken: 1,
      usersWithOauth: 2,
      usersWithActiveOauth: 1,
      usersByCountry: [
        { countryCode: 'IL', users: 30 },
        { countryCode: 'unknown', users: 3 },
        { countryCode: 'BR', users: 1 },
      ],
    });
  });

  it('lists names with signup dates and flags only, no ids or emails', async () => {
    const { service } = makeService();

    const result = await service.users();

    expect(result).toEqual({
      users: [
        {
          displayName: 'First User',
          createdAt: '2026-12-01T10:00:00.000Z',
          familyCount: 1,
          hasActiveMcpToken: true,
          googleCalendarConnected: true,
        },
        {
          displayName: 'Second User',
          createdAt: '2026-12-20T10:00:00.000Z',
          familyCount: 2,
          hasActiveMcpToken: true,
          googleCalendarConnected: false,
        },
      ],
    });
    expect(JSON.stringify(result)).not.toContain('@');
  });
});
