import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Family, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { resolveBudgetCycle, type BudgetCycle } from './budget-cycle';
import { buildBudgetInsights } from './budget-insights';
import {
  CreateBudgetDto,
  UpdateBudgetDto,
  CreateExpenseDto,
  UpdateExpenseDto,
} from './dto';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { PageQueryDto, resolvePage, toPage } from '../../pagination/pagination';

const CURRENCY_SYMBOLS: Record<string, string> = {
  ILS: '₪',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

@Injectable()
export class BudgetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationsService,
  ) {}

  async getBudgets(familyId: string) {
    const budgets = await this.prisma.budget.findMany({
      where: { familyId },
      orderBy: { createdAt: 'desc' },
      take: 200,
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
        currency: dto.currency ?? 'ILS',
        period: dto.period ?? 'MONTHLY',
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
      throw new NotFoundException('תקציב לא נמצא');
    }

    const budget = await this.prisma.budget.findUniqueOrThrow({ where: { id: budgetId } });
    this.realtime.emitBudgetUpdated(familyId, budget);

    return { data: budget };
  }

  async deleteBudget(familyId: string, budgetId: string) {
    const { count } = await this.prisma.budget.deleteMany({ where: { id: budgetId, familyId } });
    if (count === 0) {
      throw new NotFoundException('תקציב לא נמצא');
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
      familyName: family?.name ?? 'המשפחה',
      currency: family?.defaultCurrency ?? 'ILS',
      timeZone: family?.timezone ?? 'Asia/Jerusalem',
      cycle: this.serializeCycle(cycle),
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
    const expenseSelect = { amount: true, category: true, description: true, occurredAt: true } as const;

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
      }),
      this.prisma.expense.findMany({
        where: { familyId, occurredAt: { gte: previousStart, lt: previousEnd } },
        select: expenseSelect,
      }),
      ]);

    const monthlyExpenses = totals._sum.amount ?? 0;
    const budgetTotal = budgets
      .filter((budget) => budget.period === 'MONTHLY' && !budget.memberUserId)
      .reduce((total, budget) => total + budget.amount, 0);

    const spentMap = new Map<string, number>();
    for (const entry of spentByMember) {
      if (entry.spentByUserId) {
        spentMap.set(entry.spentByUserId, entry._sum.amount ?? 0);
      }
    }

    const personalBudgets = [...memberships]
      .sort((a, b) => {
        const ownerDiff = (a.role === 'OWNER' ? 0 : 1) - (b.role === 'OWNER' ? 0 : 1);
        if (ownerDiff !== 0) return ownerDiff;
        return a.joinedAt.getTime() - b.joinedAt.getTime();
      })
      .map((membership) => {
        const personalBudgetTotal = budgets
          .filter(
            (budget) =>
              budget.period === 'MONTHLY' && budget.memberUserId === membership.userId
          )
          .reduce((total, budget) => total + budget.amount, 0);
        const spent = spentMap.get(membership.userId) ?? 0;

        return {
          userId: membership.userId,
          displayName: membership.user.displayName,
          budgetTotal: personalBudgetTotal,
          spent,
          remaining: personalBudgetTotal - spent,
        };
      });

    return {
      monthlyExpenses,
      budgetTotal,
      remaining: budgetTotal - monthlyExpenses,
      personalBudgets,
      cycle: this.serializeCycle(cycle),
      insights: buildBudgetInsights({
        current: currentExpenses,
        previous: previousExpenses,
        budgetTotal,
        cycleStart: cycle.start,
        cycleEnd: cycle.end,
        now,
        currency: family?.defaultCurrency ?? 'ILS',
        timeZone: family?.timezone ?? 'Asia/Jerusalem',
      }),
    };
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
      throw new BadRequestException('בן/בת המשפחה שנבחרו אינם חברים במשפחה');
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

  private serializeCycle(cycle: BudgetCycle) {
    return {
      start: cycle.start.toISOString(),
      end: cycle.end.toISOString(),
      configuredStart: cycle.configuredStart.toISOString(),
      startDay: cycle.startDay,
      isManuallyReset: cycle.isManuallyReset,
    };
  }

  private async requireFamily(familyId: string): Promise<Family> {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) {
      throw new NotFoundException('משפחה לא נמצאה');
    }

    return family;
  }

  private async assertOwner(familyId: string, userId: string): Promise<void> {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { role: true },
    });

    if (!membership || membership.role !== 'OWNER') {
      throw new ForbiddenException('רק בעל/ת המשפחה יכולים לשנות את מחזור התקציב');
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
    const spentByUserId = await this.resolveMemberId(familyId, dto.spentByUserId);
    const expense = await this.prisma.expense.create({
      data: {
        familyId,
        amount: dto.amount,
        currency: dto.currency ?? 'ILS',
        category: dto.category,
        description: dto.description ?? null,
        occurredAt: new Date(dto.occurredAt),
        createdByUserId: userId,
        spentByUserId,
      },
    });

    this.realtime.emitExpenseCreated(familyId, expense);
    await this.notifyOwners(familyId, userId, expense);

    return { data: expense };
  }

  /**
   * A new expense pops up for the family owner(s) — whoever holds the
   * budget — unless they are the one who added it. A failed notification
   * must not undo the expense that caused it.
   */
  private async notifyOwners(
    familyId: string,
    actingUserId: string,
    expense: { id: string; amount: number; currency: string; category: string; description: string | null },
  ) {
    try {
      const [actor, owners] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: actingUserId },
          select: { displayName: true },
        }),
        this.prisma.familyMembership.findMany({
          where: { familyId, role: 'OWNER', userId: { not: actingUserId } },
          select: { userId: true },
        }),
      ]);

      const reporter = actor?.displayName ?? 'בן/בת משפחה';
      const symbol = CURRENCY_SYMBOLS[expense.currency] ?? expense.currency;
      const what = expense.description?.trim() || expense.category;

      await Promise.all(
        owners.map((owner) =>
          this.notifications.create(familyId, owner.userId, {
            type: 'EXPENSE_ADDED',
            title: 'הוצאה חדשה',
            message: `${reporter}: ${what} · ${expense.amount} ${symbol}`,
            relatedEntityType: 'Expense',
            relatedEntityId: expense.id,
          }),
        ),
      );
    } catch {
      // The expense is saved; a notification failure is not the adder's error.
    }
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
      throw new NotFoundException('הוצאה לא נמצאה');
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
      throw new NotFoundException('הוצאה לא נמצאה');
    }

    this.realtime.emitExpenseDeleted(familyId, expenseId);

    return { success: true };
  }
}
