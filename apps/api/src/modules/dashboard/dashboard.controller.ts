import { Controller, Get, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ApiPlain, ApiSessionAuth, ApiStandardErrors, DashboardDto } from '../../api-docs';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { Model, Types } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { Task, TaskDocument } from '../../database/models/task.model';
import { CalendarEvent, CalendarEventDocument } from '../../database/models/calendar-event.model';
import { Notification, NotificationDocument } from '../../database/models/notification.model';
import { Expense, ExpenseDocument } from '../../database/models/expense.model';
import { Budget, BudgetDocument } from '../../database/models/budget.model';
import { BabyLog, BabyLogDocument } from '../../database/models/baby-log.model';
import { BabyProfile, BabyProfileDocument } from '../../database/models/baby-profile.model';
import { Family, FamilyDocument } from '../../database/models/family.model';
import { resolveBudgetCycle } from '../budget/budget-cycle';

interface CategoryTotal {
  _id: string;
  total: number;
}

@ApiTags('dashboard')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/dashboard')
export class DashboardController {
  constructor(
    @InjectModel(Task.name) private taskModel: Model<TaskDocument>,
    @InjectModel(CalendarEvent.name) private eventModel: Model<CalendarEventDocument>,
    @InjectModel(Notification.name) private notificationModel: Model<NotificationDocument>,
    @InjectModel(Expense.name) private expenseModel: Model<ExpenseDocument>,
    @InjectModel(Budget.name) private budgetModel: Model<BudgetDocument>,
    @InjectModel(BabyLog.name) private babyLogModel: Model<BabyLogDocument>,
    @InjectModel(BabyProfile.name) private babyProfileModel: Model<BabyProfileDocument>,
    @InjectModel(Family.name) private familyModel: Model<FamilyDocument>,
  ) {}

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
    const family = await this.familyModel.findById(familyId).lean().exec();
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
      this.taskModel
        .find({ familyId, status: { $ne: 'COMPLETED' }, dueAt: { $gte: startOfToday, $lt: startOfTomorrow } })
        .limit(5)
        .exec(),
      this.taskModel
        .find({ familyId, status: { $ne: 'COMPLETED' }, dueAt: { $lt: startOfToday } })
        .sort({ dueAt: 1 })
        .limit(5)
        .exec(),
      this.taskModel
        .find({ familyId, status: { $ne: 'COMPLETED' }, dueAt: { $gte: startOfTomorrow } })
        .sort({ dueAt: 1 })
        .limit(5)
        .exec(),
      this.eventModel
        .find({ familyId, startsAt: { $gte: startOfToday, $lt: startOfTomorrow } })
        .sort({ startsAt: 1 })
        .exec(),
      this.eventModel
        .find({ familyId, startsAt: { $gte: startOfTomorrow } })
        .sort({ startsAt: 1 })
        .limit(5)
        .exec(),
      this.babyLogModel.find({ familyId }).sort({ occurredAt: -1 }).limit(5).exec(),
      this.babyProfileModel.find({ familyId }).sort({ createdAt: 1 }).exec(),
      this.notificationModel
        .find({ familyId, recipientUserId: userId, readAt: null })
        .sort({ createdAt: -1 })
        .limit(5)
        .exec(),
      this.notificationModel
        .countDocuments({ familyId, recipientUserId: userId, readAt: null })
        .exec(),
      this.budgetModel
        .find({ familyId })
        .select('amount currency period name')
        .exec(),
      this.expenseModel
        .find({ familyId, occurredAt: { $gte: cycle.start, $lt: cycle.end } })
        .select('amount currency category occurredAt description')
        .sort({ occurredAt: -1 })
        .limit(20)
        .exec(),
      this.expenseModel
        .aggregate<CategoryTotal>([
          {
            $match: {
              familyId: toObjectId(familyId),
              occurredAt: { $gte: cycle.start, $lt: cycle.end },
            },
          },
          { $group: { _id: '$category', total: { $sum: '$amount' } } },
        ])
        .exec(),
    ]);

    const budgetAmount = monthlyBudget
      .filter((budget) => budget.period === 'MONTHLY')
      .reduce((sum, budget) => sum + budget.amount, 0);
    const monthlyExpenses = categoryTotals.reduce((sum, entry) => sum + entry.total, 0);

    return {
      tasks: { today: todayTasks, overdue: overdueTasks, upcoming: upcomingTasks },
      events: { today: todayEvents, upcoming: upcomingEvents },
      babyLogs: { recent: recentBabyLogs, profiles: babyProfiles },
      budget: {
        monthlyExpenses,
        budgetAmount,
        remaining: budgetAmount - monthlyExpenses,
        categoryBreakdown: Object.fromEntries(
          categoryTotals.map((entry) => [entry._id ?? 'אחר', entry.total]),
        ),
        recentExpenses: expensesThisCycle,
      },
      notifications: { unread: unreadNotifications, unreadCount },
    };
  }
}

const toObjectId = (value: string) => {
  return new Types.ObjectId(value);
};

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
