import { Controller, Get, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ApiPlain, ApiSessionAuth, ApiStandardErrors, DashboardDto } from '../../api-docs';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { PrismaService } from '../../database/prisma.service';
import { resolveBudgetCycle } from '../budget/budget-cycle';

@ApiTags('dashboard')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({
    summary: 'Aggregated overview for the current family',
    description:
      'One call for the app home screen: today, overdue and upcoming tasks, the same for events, the latest baby logs, the monthly budget and the unread notifications. An empty, well-formed object is returned when the caller has no family yet.',
  })
  @ApiPlain(DashboardDto, 'Everything the home screen renders, in one payload.')
  async getDashboard(@Req() req: AuthenticatedRequest) {
    const user = req.user;

    if (!user?.familyId) {
      return emptyDashboard();
    }

    const { familyId, id: userId } = user;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTomorrow = new Date(startOfToday);
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

    // "This month" on the home screen is the family's budget cycle, the same
    // window the budget page uses — a salary that lands on the 10th makes the
    // 10th the reset, and the two screens must not disagree about it.
    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { budgetStartDay: true, timezone: true, budgetCycleResetAt: true },
    });

    const cycle = resolveBudgetCycle({
      now: new Date(),
      startDay: family?.budgetStartDay,
      timeZone: family?.timezone,
      manualResetAt: family?.budgetCycleResetAt ?? null,
    });

    const [
      todayTasks,
      overdueTasks,
      upcomingTasks,
      todayEvents,
      upcomingEvents,
      recentBabyLogs,
      babyProfiles,
      unreadNotifications,
      unreadCount,
      monthlyBudget,
      expensesThisCycle,
      categoryTotals,
    ] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          familyId,
          status: { not: 'COMPLETED' },
          dueAt: { gte: startOfToday, lt: startOfTomorrow },
        },
        orderBy: { dueAt: 'asc' },
        take: 5,
      }),
      this.prisma.task.findMany({
        where: { familyId, status: { not: 'COMPLETED' }, dueAt: { lt: startOfToday } },
        orderBy: { dueAt: 'asc' },
        take: 5,
      }),
      this.prisma.task.findMany({
        where: {
          familyId,
          status: { not: 'COMPLETED' },
          dueAt: { gte: startOfTomorrow },
        },
        orderBy: { dueAt: 'asc' },
        take: 5,
      }),
      this.prisma.calendarEvent.findMany({
        where: { familyId, startsAt: { gte: startOfToday, lt: startOfTomorrow } },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.calendarEvent.findMany({
        where: { familyId, startsAt: { gte: startOfTomorrow } },
        orderBy: { startsAt: 'asc' },
        take: 5,
      }),
      this.prisma.babyLog.findMany({
        where: { familyId },
        orderBy: { occurredAt: 'desc' },
        take: 5,
      }),
      this.prisma.babyProfile.findMany({ where: { familyId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.notification.findMany({
        where: { familyId, recipientUserId: userId, readAt: null },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.notification.count({
        where: { familyId, recipientUserId: userId, readAt: null },
      }),
      this.prisma.budget.findMany({
        where: { familyId },
        select: { amount: true, currency: true, period: true, name: true, memberUserId: true },
      }),
      this.prisma.expense.findMany({
        where: { familyId, occurredAt: { gte: cycle.start, lt: cycle.end } },
        select: {
          amount: true,
          currency: true,
          category: true,
          occurredAt: true,
          description: true,
        },
        orderBy: { occurredAt: 'desc' },
        take: 20,
      }),
      this.prisma.expense.groupBy({
        by: ['category'],
        where: { familyId, occurredAt: { gte: cycle.start, lt: cycle.end } },
        _sum: { amount: true },
      }),
    ]);

    const budgetAmount = monthlyBudget
      .filter((budget) => budget.period === 'MONTHLY' && !budget.memberUserId)
      .reduce((sum, budget) => sum + budget.amount, 0);
    const monthlyExpenses = categoryTotals.reduce(
      (sum, entry) => sum + (entry._sum.amount ?? 0),
      0,
    );

    return {
      tasks: { today: todayTasks, overdue: overdueTasks, upcoming: upcomingTasks },
      events: { today: todayEvents, upcoming: upcomingEvents },
      babyLogs: { recent: recentBabyLogs, profiles: babyProfiles },
      budget: {
        monthlyExpenses,
        budgetAmount,
        remaining: budgetAmount - monthlyExpenses,
        categoryBreakdown: Object.fromEntries(
          categoryTotals.map((entry) => [entry.category ?? 'אחר', entry._sum.amount ?? 0]),
        ),
        recentExpenses: expensesThisCycle,
      },
      notifications: { unread: unreadNotifications, unreadCount },
    };
  }
}

const emptyDashboard = () => {
  return {
    tasks: { today: [], overdue: [], upcoming: [] },
    events: { today: [], upcoming: [] },
    babyLogs: { recent: [], profiles: [] },
    budget: {
      monthlyExpenses: 0,
      budgetAmount: 0,
      remaining: 0,
      categoryBreakdown: {},
      recentExpenses: [],
    },
    notifications: { unread: [], unreadCount: 0 },
  };
};
