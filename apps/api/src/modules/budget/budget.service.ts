import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Family, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { resolveBudgetCycle, type BudgetCycle } from './budget-cycle';
import { buildBudgetInsights } from './budget-insights';
import {
  BUDGET_DEFAULT_CURRENCY,
  BUDGET_DEFAULT_PERIOD,
  BUDGET_DEFAULT_TIME_ZONE,
  BUDGET_LIST_LIMIT,
  BUDGET_MESSAGES,
} from './budget.constants';
import { BudgetExpenseNotifications } from './budget-expense-notifications';
import { BudgetMonthlySummary } from './budget-monthly-summary';
import { buildPersonalBudgets, familyBudgetTotal, serializeCycle } from './budget-summary';
import {
  CreateBudgetDto,
  UpdateBudgetDto,
  CreateExpenseDto,
  UpdateExpenseDto,
} from './dto';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { previousMonthBounds, summarizeCategories } from './monthly-summary';
import { PageQueryDto, resolvePage, toPage } from '../../pagination/pagination';

/**
 * Budgets, expenses and the cycle summary behind the budget page.
 *
 * The pieces live beside this file: constants and texts in
 * `budget.constants.ts`, pure summary shaping in `budget-summary.ts`, the
 * monthly-summary cron path in `budget-monthly-summary.ts` and the owner
 * heads-up in `budget-expense-notifications.ts`. This class keeps the
 * queries and the public API the controller and tests use.
 */
@Injectable()
export class BudgetService {
  private readonly monthlySummary: BudgetMonthlySummary;
  private readonly expenseNotifications: BudgetExpenseNotifications;

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    notifications: NotificationsService,
  ) {
    this.monthlySummary = new BudgetMonthlySummary(prisma, notifications);
    this.expenseNotifications = new BudgetExpenseNotifications(prisma, notifications);
  }

  async getBudgets(familyId: string) {
    const budgets = await this.prisma.budget.findMany({
      where: { familyId },
      orderBy: { createdAt: 'desc' },
      take: BUDGET_LIST_LIMIT,
    });

    return { data: budgets };
  }

  async createBudget(familyId: string, dto: CreateBudgetDto) {
    const memberUserId = await this.resolveMemberId(familyId, dto.memberUserId);
    const budget = await this.prisma.budget.create({
      data: {
        familyId,
        name: dto.name,
        amount: dto.amount,
        currency: dto.currency ?? BUDGET_DEFAULT_CURRENCY,
        period: dto.period ?? BUDGET_DEFAULT_PERIOD,
        memberUserId,
      },
    });

    this.realtime.emitBudgetCreated(familyId, budget);

    return { data: budget };
  }

  async updateBudget(familyId: string, budgetId: string, dto: UpdateBudgetDto) {
    const update: Prisma.BudgetUncheckedUpdateInput = {};
    if (dto.name !== undefined) update.name = dto.name;
    if (dto.amount !== undefined) update.amount = dto.amount;
    if (dto.currency !== undefined) update.currency = dto.currency;
    if (dto.period !== undefined) update.period = dto.period;
    if (dto.memberUserId !== undefined) {
      update.memberUserId = await this.resolveMemberId(familyId, dto.memberUserId);
    }

    const { count } = await this.prisma.budget.updateMany({
      where: { id: budgetId, familyId },
      data: update,
    });

    if (count === 0) {
      throw new NotFoundException(BUDGET_MESSAGES.budgetNotFound);
    }

    const budget = await this.prisma.budget.findUniqueOrThrow({ where: { id: budgetId } });
    this.realtime.emitBudgetUpdated(familyId, budget);

    return { data: budget };
  }

  async deleteBudget(familyId: string, budgetId: string) {
    const { count } = await this.prisma.budget.deleteMany({ where: { id: budgetId, familyId } });
    if (count === 0) {
      throw new NotFoundException(BUDGET_MESSAGES.budgetNotFound);
    }
    return { success: true };
  }

  /**
   * The three numbers above the budget page.
   *
   * Computed here rather than in the browser: the expenses list is paginated, so
   * a client that adds up the rows it happens to hold would show a monthly total
   * that shrinks as pages load and changes when a page is not fetched at all.
   *
   * "The month" is the family's cycle, not necessarily the calendar one: see
   * `budget-cycle.ts` for the configured start day and the manual reset.
   */
  async getSummary(familyId: string) {
    return { data: await this.summaryFor(familyId) };
  }

  /** The current cycle's expenses and the family header, for the Excel export. */
  async getExpensesForExport(familyId: string) {
    const cycle = await this.cycleFor(familyId);
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });

    const expenses = await this.prisma.expense.findMany({
      where: { familyId, occurredAt: { gte: cycle.start, lt: cycle.end } },
      orderBy: { occurredAt: 'asc' },
    });

    return {
      familyName: family?.name ?? BUDGET_MESSAGES.defaultFamilyName,
      currency: family?.defaultCurrency ?? BUDGET_DEFAULT_CURRENCY,
      timeZone: family?.timezone ?? BUDGET_DEFAULT_TIME_ZONE,
      cycle: serializeCycle(cycle),
      expenses: expenses.map((expense) => ({
        id: expense.id,
        amount: expense.amount,
        currency: expense.currency,
        category: expense.category,
        description: expense.description ?? undefined,
        occurredAt: expense.occurredAt,
      })),
    };
  }

  /** Moves the cycle start to a new day of the month and clears a manual reset. */
  async updateCycle(familyId: string, userId: string, startDay: number) {
    await this.assertOwner(familyId, userId);
    await this.requireFamily(familyId);

    await this.prisma.family.update({
      where: { id: familyId },
      data: { budgetStartDay: startDay, budgetCycleResetAt: null },
    });

    return { data: await this.summaryFor(familyId) };
  }

  /** Starts counting the running cycle again from now; expenses are kept. */
  async resetCycle(familyId: string, userId: string) {
    await this.assertOwner(familyId, userId);
    await this.requireFamily(familyId);

    await this.prisma.family.update({
      where: { id: familyId },
      data: { budgetCycleResetAt: new Date() },
    });

    return { data: await this.summaryFor(familyId) };
  }

  /** Undoes a manual reset, returning to the configured start day. */
  async clearCycleReset(familyId: string, userId: string) {
    await this.assertOwner(familyId, userId);
    await this.requireFamily(familyId);

    await this.prisma.family.update({
      where: { id: familyId },
      data: { budgetCycleResetAt: null },
    });

    return { data: await this.summaryFor(familyId) };
  }

  private async summaryFor(familyId: string) {
    const cycle = await this.cycleFor(familyId);
    const now = new Date();
    // The previous cycle over the same elapsed stretch, so comparisons are
    // like for like even halfway through a cycle.
    const cycleMs = cycle.end.getTime() - cycle.configuredStart.getTime();
    const previousStart = new Date(cycle.configuredStart.getTime() - cycleMs);
    const previousEnd = new Date(previousStart.getTime() + (now.getTime() - cycle.start.getTime()));
    const expenseSelect = {
      id: true,
      amount: true,
      currency: true,
      category: true,
      description: true,
      occurredAt: true,
      spentByUserId: true,
    } as const;

    const [budgets, totals, spentByMember, memberships, family, currentExpenses, previousExpenses] =
      await Promise.all([
      this.prisma.budget.findMany({
        where: { familyId },
        select: { amount: true, period: true, memberUserId: true },
      }),
      this.prisma.expense.aggregate({
        where: { familyId, occurredAt: { gte: cycle.start, lt: cycle.end } },
        _sum: { amount: true },
      }),
      this.prisma.expense.groupBy({
        by: ['spentByUserId'],
        where: { familyId, occurredAt: { gte: cycle.start, lt: cycle.end } },
        _sum: { amount: true },
      }),
      this.prisma.familyMembership.findMany({
        where: { familyId },
        select: { userId: true, role: true, joinedAt: true, user: { select: { displayName: true } } },
      }),
      this.prisma.family.findUnique({
        where: { id: familyId },
        select: { defaultCurrency: true, timezone: true },
      }),
      this.prisma.expense.findMany({
        where: { familyId, occurredAt: { gte: cycle.start, lt: cycle.end } },
        select: expenseSelect,
        orderBy: { occurredAt: 'desc' },
      }),
      this.prisma.expense.findMany({
        where: { familyId, occurredAt: { gte: previousStart, lt: previousEnd } },
        select: expenseSelect,
      }),
      ]);

    const monthlyExpenses = totals._sum.amount ?? 0;
    const budgetTotal = familyBudgetTotal(budgets);
    const personalBudgets = buildPersonalBudgets(
      memberships,
      budgets,
      spentByMember,
      currentExpenses
    );

    const lastMonth = await this.lastMonthFor(
      familyId,
      family?.timezone ?? BUDGET_DEFAULT_TIME_ZONE,
      now
    );

    return {
      monthlyExpenses,
      budgetTotal,
      remaining: budgetTotal - monthlyExpenses,
      personalBudgets,
      cycle: serializeCycle(cycle),
      insights: buildBudgetInsights({
        current: currentExpenses,
        previous: previousExpenses,
        budgetTotal,
        cycleStart: cycle.start,
        cycleEnd: cycle.end,
        now,
        currency: family?.defaultCurrency ?? BUDGET_DEFAULT_CURRENCY,
        timeZone: family?.timezone ?? BUDGET_DEFAULT_TIME_ZONE,
      }),
      lastMonth,
    };
  }

  /** The previous calendar month's spending by category, with percentages. */
  private async lastMonthFor(familyId: string, timeZone: string, now: Date) {
    const bounds = previousMonthBounds(now, timeZone);
    const expenses = await this.prisma.expense.findMany({
      where: { familyId, occurredAt: { gte: bounds.start, lt: bounds.end } },
      select: { amount: true, category: true },
    });
    const { total, categories } = summarizeCategories(expenses);

    return {
      start: bounds.start.toISOString(),
      end: bounds.end.toISOString(),
      total,
      categories,
    };
  }

  /** Sends last month's summary to everyone crossing into a new month. */
  async runMonthlySummary(now: Date = new Date()) {
    return this.monthlySummary.run(now);
  }

  /** A budget or expense may belong to one member of this family, or to nobody. */
  private async resolveMemberId(
    familyId: string,
    memberUserId?: string | null
  ): Promise<string | null> {
    if (memberUserId === undefined || memberUserId === null || memberUserId === '') {
      return null;
    }

    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId: memberUserId },
      select: { id: true },
    });

    if (!membership) {
      throw new BadRequestException(BUDGET_MESSAGES.memberNotInFamily);
    }

    return memberUserId;
  }

  private async cycleFor(familyId: string): Promise<BudgetCycle> {
    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { budgetStartDay: true, timezone: true, budgetCycleResetAt: true },
    });

    return resolveBudgetCycle({
      now: new Date(),
      startDay: family?.budgetStartDay,
      timeZone: family?.timezone,
      manualResetAt: family?.budgetCycleResetAt ?? null,
    });
  }

  private async requireFamily(familyId: string): Promise<Family> {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) {
      throw new NotFoundException(BUDGET_MESSAGES.familyNotFound);
    }

    return family;
  }

  private async assertOwner(familyId: string, userId: string): Promise<void> {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { role: true },
    });

    if (!membership || membership.role !== 'OWNER') {
      throw new ForbiddenException(BUDGET_MESSAGES.ownerOnlyCycle);
    }
  }

  async getExpenses(familyId: string, query: PageQueryDto = {}) {
    const { limit, offset } = resolvePage(query);

    const expenses = await this.prisma.expense.findMany({
      where: { familyId },
      orderBy: { occurredAt: 'desc' },
      skip: offset,
      take: limit + 1,
    });

    return toPage(expenses, limit);
  }

  async createExpense(familyId: string, userId: string, dto: CreateExpenseDto) {
    // Default: the expense is on whoever writes it. An explicit null (or
    // empty string) means unassigned; another member can be chosen instead.
    const spentByUserId =
      dto.spentByUserId === undefined
        ? userId
        : await this.resolveMemberId(familyId, dto.spentByUserId);
    const expense = await this.prisma.expense.create({
      data: {
        familyId,
        amount: dto.amount,
        currency: dto.currency ?? BUDGET_DEFAULT_CURRENCY,
        category: dto.category,
        description: dto.description ?? null,
        occurredAt: new Date(dto.occurredAt),
        createdByUserId: userId,
        spentByUserId,
      },
    });

    this.realtime.emitExpenseCreated(familyId, expense);
    await this.expenseNotifications.notifyOwners(familyId, userId, expense);

    return { data: expense };
  }

  async updateExpense(familyId: string, expenseId: string, dto: UpdateExpenseDto) {
    const update: Prisma.ExpenseUncheckedUpdateInput = {};
    if (dto.amount !== undefined) update.amount = dto.amount;
    if (dto.currency !== undefined) update.currency = dto.currency;
    if (dto.category !== undefined) update.category = dto.category;
    if (dto.description !== undefined) update.description = dto.description;
    if (dto.occurredAt !== undefined) update.occurredAt = new Date(dto.occurredAt);
    if (dto.spentByUserId !== undefined) {
      update.spentByUserId = await this.resolveMemberId(familyId, dto.spentByUserId);
    }

    const { count } = await this.prisma.expense.updateMany({
      where: { id: expenseId, familyId },
      data: update,
    });

    if (count === 0) {
      throw new NotFoundException(BUDGET_MESSAGES.expenseNotFound);
    }

    const expense = await this.prisma.expense.findUniqueOrThrow({ where: { id: expenseId } });
    this.realtime.emitExpenseUpdated(familyId, expense);

    return { data: expense };
  }

  async deleteExpense(familyId: string, expenseId: string) {
    const { count } = await this.prisma.expense.deleteMany({
      where: { id: expenseId, familyId },
    });

    if (count === 0) {
      throw new NotFoundException(BUDGET_MESSAGES.expenseNotFound);
    }

    this.realtime.emitExpenseDeleted(familyId, expenseId);

    return { success: true };
  }
}

