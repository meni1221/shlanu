import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { isValidObjectId, Model, Types } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { Budget, BudgetDocument } from '../../database/models/budget.model';
import { Expense, ExpenseDocument } from '../../database/models/expense.model';
import { Family, FamilyDocument } from '../../database/models/family.model';
import {
  FamilyMembership,
  FamilyMembershipDocument,
} from '../../database/models/family-membership.model';
import { resolveBudgetCycle, type BudgetCycle } from './budget-cycle';
import {
  CreateBudgetDto,
  UpdateBudgetDto,
  CreateExpenseDto,
  UpdateExpenseDto,
} from './dto';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { PageQueryDto, resolvePage, toPage } from '../../pagination/pagination';

@Injectable()
export class BudgetService {
  constructor(
    @InjectModel(Budget.name) private budgetModel: Model<BudgetDocument>,
    @InjectModel(Expense.name) private expenseModel: Model<ExpenseDocument>,
    @InjectModel(Family.name) private familyModel: Model<FamilyDocument>,
    @InjectModel(FamilyMembership.name)
    private membershipModel: Model<FamilyMembershipDocument>,
    private readonly realtime: RealtimeGateway,
  ) {}

  async getBudgets(familyId: string) {
    const budgets = await this.budgetModel
      .find({ familyId })
      .sort({ createdAt: -1 })
      .limit(200)
      .exec();
    return { data: budgets };
  }

  async createBudget(familyId: string, dto: CreateBudgetDto) {
    const budget = await this.budgetModel.create({
      familyId,
      name: dto.name,
      amount: dto.amount,
      currency: dto.currency ?? 'ILS',
      period: dto.period ?? 'MONTHLY',
    });

    this.realtime.emitBudgetCreated(familyId, budget.toJSON());

    return { data: budget };
  }

  async updateBudget(familyId: string, budgetId: string, dto: UpdateBudgetDto) {
    if (!isValidObjectId(budgetId)) {
      throw new NotFoundException('תקציב לא נמצא');
    }

    const update: Record<string, unknown> = {};
    if (dto.name !== undefined) update.name = dto.name;
    if (dto.amount !== undefined) update.amount = dto.amount;
    if (dto.currency !== undefined) update.currency = dto.currency;
    if (dto.period !== undefined) update.period = dto.period;

    const budget = await this.budgetModel
      .findOneAndUpdate({ _id: budgetId, familyId }, { $set: update }, { new: true })
      .exec();

    if (!budget) {
      throw new NotFoundException('תקציב לא נמצא');
    }

    this.realtime.emitBudgetUpdated(familyId, budget.toJSON());

    return { data: budget };
  }

  async deleteBudget(familyId: string, budgetId: string) {
    if (!isValidObjectId(budgetId)) {
      throw new NotFoundException('תקציב לא נמצא');
    }

    const result = await this.budgetModel.deleteOne({ _id: budgetId, familyId }).exec();
    if (result.deletedCount === 0) {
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
    const family = isValidObjectId(familyId)
      ? await this.familyModel.findById(familyId).lean().exec()
      : null;

    const expenses = await this.expenseModel
      .find({ familyId, occurredAt: { $gte: cycle.start, $lt: cycle.end } })
      .sort({ occurredAt: 1 })
      .exec();

    return {
      familyName: family?.name ?? 'המשפחה',
      currency: family?.defaultCurrency ?? 'ILS',
      timeZone: family?.timezone ?? 'Asia/Jerusalem',
      cycle: this.serializeCycle(cycle),
      expenses: expenses.map((expense) => ({
        id: expense._id.toString(),
        amount: expense.amount,
        currency: expense.currency,
        category: expense.category,
        description: expense.description,
        occurredAt: expense.occurredAt,
      })),
    };
  }

  /** Moves the cycle start to a new day of the month and clears a manual reset. */
  async updateCycle(familyId: string, userId: string, startDay: number) {
    await this.assertOwner(familyId, userId);

    const family = await this.requireFamily(familyId);
    family.budgetStartDay = startDay;
    family.budgetCycleResetAt = null;
    await family.save();

    return { data: await this.summaryFor(familyId) };
  }

  /** Starts counting the running cycle again from now; expenses are kept. */
  async resetCycle(familyId: string, userId: string) {
    await this.assertOwner(familyId, userId);

    const family = await this.requireFamily(familyId);
    family.budgetCycleResetAt = new Date();
    await family.save();

    return { data: await this.summaryFor(familyId) };
  }

  /** Undoes a manual reset, returning to the configured start day. */
  async clearCycleReset(familyId: string, userId: string) {
    await this.assertOwner(familyId, userId);

    const family = await this.requireFamily(familyId);
    family.budgetCycleResetAt = null;
    await family.save();

    return { data: await this.summaryFor(familyId) };
  }

  private async summaryFor(familyId: string) {
    const cycle = await this.cycleFor(familyId);

    const [budgets, totals] = await Promise.all([
      this.budgetModel.find({ familyId }).select('amount period').exec(),
      this.expenseModel
        .aggregate<{ _id: null; total: number }>([
          {
            $match: {
              familyId: new Types.ObjectId(familyId),
              occurredAt: { $gte: cycle.start, $lt: cycle.end },
            },
          },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .exec(),
    ]);

    const monthlyExpenses = totals[0]?.total ?? 0;
    const budgetTotal = budgets
      .filter((budget) => budget.period === 'MONTHLY')
      .reduce((total, budget) => total + budget.amount, 0);

    return {
      monthlyExpenses,
      budgetTotal,
      remaining: budgetTotal - monthlyExpenses,
      cycle: this.serializeCycle(cycle),
    };
  }

  private async cycleFor(familyId: string): Promise<BudgetCycle> {
    const family = isValidObjectId(familyId)
      ? await this.familyModel.findById(familyId).lean().exec()
      : null;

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

  private async requireFamily(familyId: string): Promise<FamilyDocument> {
    if (!isValidObjectId(familyId)) {
      throw new NotFoundException('משפחה לא נמצאה');
    }

    const family = await this.familyModel.findById(familyId).exec();
    if (!family) {
      throw new NotFoundException('משפחה לא נמצאה');
    }

    return family;
  }

  private async assertOwner(familyId: string, userId: string): Promise<void> {
    const membership = isValidObjectId(familyId)
      ? await this.membershipModel.findOne({ familyId, userId }).exec()
      : null;

    if (!membership || membership.role !== 'OWNER') {
      throw new ForbiddenException('רק בעל/ת המשפחה יכולים לשנות את מחזור התקציב');
    }
  }

  async getExpenses(familyId: string, query: PageQueryDto = {}) {
    const { limit, offset } = resolvePage(query);
    const expenses = await this.expenseModel
      .find({ familyId })
      .sort({ occurredAt: -1 })
      .skip(offset)
      .limit(limit + 1)
      .exec();
    return toPage(expenses, limit);
  }

  async createExpense(familyId: string, userId: string, dto: CreateExpenseDto) {
    const expense = await this.expenseModel.create({
      familyId,
      amount: dto.amount,
      currency: dto.currency ?? 'ILS',
      category: dto.category,
      description: dto.description,
      occurredAt: new Date(dto.occurredAt),
      createdByUserId: userId,
    });

    this.realtime.emitExpenseCreated(familyId, expense.toJSON());

    return { data: expense };
  }

  async updateExpense(familyId: string, expenseId: string, dto: UpdateExpenseDto) {
    if (!isValidObjectId(expenseId)) {
      throw new NotFoundException('הוצאה לא נמצאה');
    }

    const update: Record<string, unknown> = {};
    if (dto.amount !== undefined) update.amount = dto.amount;
    if (dto.currency !== undefined) update.currency = dto.currency;
    if (dto.category !== undefined) update.category = dto.category;
    if (dto.description !== undefined) update.description = dto.description;
    if (dto.occurredAt !== undefined) update.occurredAt = new Date(dto.occurredAt);

    const expense = await this.expenseModel
      .findOneAndUpdate({ _id: expenseId, familyId }, { $set: update }, { new: true })
      .exec();

    if (!expense) {
      throw new NotFoundException('הוצאה לא נמצאה');
    }

    this.realtime.emitExpenseUpdated(familyId, expense.toJSON());

    return { data: expense };
  }

  async deleteExpense(familyId: string, expenseId: string) {
    if (!isValidObjectId(expenseId)) {
      throw new NotFoundException('הוצאה לא נמצאה');
    }

    const result = await this.expenseModel.deleteOne({ _id: expenseId, familyId }).exec();
    if (result.deletedCount === 0) {
      throw new NotFoundException('הוצאה לא נמצאה');
    }

    this.realtime.emitExpenseDeleted(familyId, expenseId);

    return { success: true };
  }
}
