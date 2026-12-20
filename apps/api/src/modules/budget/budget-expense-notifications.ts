import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  BUDGET_MESSAGES,
  CURRENCY_SYMBOLS,
  EXPENSE_ADDED_NOTIFICATION_TYPE,
} from './budget.constants';

/**
 * The "new expense" heads-up for the family owner(s). Kept apart from
 * `BudgetService`; a failed notification must not undo the expense that
 * caused it, so this never throws.
 */
export class BudgetExpenseNotifications {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService
  ) {}

  /**
   * A new expense pops up for the family owner(s) — whoever holds the
   * budget — unless they are the one who added it. A failed notification
   * must not undo the expense that caused it.
   */
  async notifyOwners(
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

      const reporter = actor?.displayName ?? BUDGET_MESSAGES.unknownReporter;
      const symbol = CURRENCY_SYMBOLS[expense.currency] ?? expense.currency;
      const what = expense.description?.trim() || expense.category;

      await Promise.all(
        owners.map((owner) =>
          this.notifications.create(familyId, owner.userId, {
            type: EXPENSE_ADDED_NOTIFICATION_TYPE,
            title: BUDGET_MESSAGES.expenseAddedTitle,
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

}
