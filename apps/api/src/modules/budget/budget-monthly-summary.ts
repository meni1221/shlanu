import { PrismaService } from '../../database/prisma.service';
import { withNotificationDefaults } from '../../database/notification-prefs';
import { DEFAULT_TIME_ZONE, zonedDayBounds, zonedParts } from '../../time/zoned-time';
import { NotificationsService } from '../notifications/notifications.service';
import { BUDGET_DEFAULT_CURRENCY } from './budget.constants';
import {
  MONTHLY_SUMMARY_TYPE,
  buildMonthlySummaryMessage,
  monthLabel,
  previousMonthBounds,
  summarizeCategories,
} from './monthly-summary';

/**
 * Last month's expense summary, sent to everyone whose local clock just
 * crossed into a new month. Kept apart from `BudgetService` so the hourly
 * cron path reads on its own; the service delegates `runMonthlySummary`
 * here unchanged.
 */
export class BudgetMonthlySummary {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService
  ) {}

  /**
   * Sends last month's expense summary to everyone whose local clock just
   * crossed into a new month.
   *
   * Called hourly by the Worker cron, like the digest: it only acts on the
   * 1st of the month at the digest hour (default 07:00 local), at most once
   * per person, and a month with no expenses sends nothing. The message
   * carries each category's share in percent; the budget page draws the
   * same numbers as a donut.
   */
  async run(now: Date = new Date()) {
    const stats = {
      sent: 0,
      failed: 0,
      skipped: { outsideWindow: 0, disabled: 0, alreadySent: 0, noExpenses: 0 },
      checkedAt: now.toISOString(),
    };
    const hour = monthlySummaryHour();

    const memberships = await this.prisma.familyMembership.findMany({
      select: {
        familyId: true,
        user: {
          select: { id: true, timezone: true, notificationPreferences: true },
        },
        family: { select: { timezone: true, defaultCurrency: true } },
      },
    });

    // One computation per family, however many members it has.
    const byFamily = new Map<string, { title: string; message: string } | null>();

    for (const membership of memberships) {
      const { user, familyId } = membership;

      try {
        const timeZone = timeZoneOf(
          user.timezone,
          timeZoneOf(membership.family.timezone, DEFAULT_TIME_ZONE)
        );
        const local = zonedParts(now, timeZone);

        if (local.day !== 1 || local.hour !== hour) {
          stats.skipped.outsideWindow += 1;
          continue;
        }

        if (!withNotificationDefaults(user.notificationPreferences).monthlySummary) {
          stats.skipped.disabled += 1;
          continue;
        }

        const { start } = zonedDayBounds(now, timeZone);
        const alreadySent = await this.prisma.notification.count({
          where: {
            recipientUserId: user.id,
            type: MONTHLY_SUMMARY_TYPE,
            createdAt: { gte: start },
          },
        });
        if (alreadySent > 0) {
          stats.skipped.alreadySent += 1;
          continue;
        }

        if (!byFamily.has(familyId)) {
          const bounds = previousMonthBounds(now, timeZone);
          const expenses = await this.prisma.expense.findMany({
            where: { familyId, occurredAt: { gte: bounds.start, lt: bounds.end } },
            select: { amount: true, category: true },
          });
          const summary = summarizeCategories(expenses);
          byFamily.set(
            familyId,
            summary.total > 0
              ? buildMonthlySummaryMessage({
                  label: monthLabel(bounds.start, timeZone),
                  total: summary.total,
                  categories: summary.categories,
                  currency: membership.family.defaultCurrency ?? BUDGET_DEFAULT_CURRENCY,
                })
              : null
          );
        }

        const message = byFamily.get(familyId);
        if (!message) {
          stats.skipped.noExpenses += 1;
          continue;
        }

        await this.notifications.create(familyId, user.id, {
          type: MONTHLY_SUMMARY_TYPE,
          title: message.title,
          message: message.message,
        });
        stats.sent += 1;
      } catch {
        // One person's failed push must not stop the rest of the families.
        stats.failed += 1;
      }
    }

    return stats;
  }

}

/** The local hour the monthly summary goes out, shared with the digest. */
const monthlySummaryHour = (): number => {
  const parsed = Number(process.env.DIGEST_HOUR?.trim());
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 23 ? parsed : 7;
};

/** A stored timezone somebody typed once; unknown ones fall back. */
const timeZoneOf = (candidate: string | null | undefined, fallback: string): string => {
  if (!candidate) return fallback;

  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate });
    return candidate;
  } catch {
    return fallback;
  }
};
