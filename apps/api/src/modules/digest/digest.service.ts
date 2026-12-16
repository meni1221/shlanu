import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { withNotificationDefaults } from '../../database/notification-prefs';
import type { MailMessage } from '../../mail/messages';
import { MailService } from '../../mail/mail.service';
import {
  DEFAULT_TIME_ZONE,
  zonedDayBounds,
  zonedHour,
} from '../../time/zoned-time';
import { NotificationsService } from '../notifications/notifications.service';
import { buildDigestEmail } from './digest-email';
import {
  buildDigest,
  type DigestInput,
  type DigestMessage,
} from './digest-summary';

/** The notification type the digest is stored and pushed under. */
export const DAILY_DIGEST_TYPE = 'DAILY_DIGEST';

/** The local hour a digest is meant for, unless the deployment says otherwise. */
const DEFAULT_DIGEST_HOUR = 7;

const digestHour = (): number => {
  const raw = process.env.DIGEST_HOUR?.trim();
  if (!raw) return DEFAULT_DIGEST_HOUR;

  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 23 ? parsed : DEFAULT_DIGEST_HOUR;
};

/**
 * A stored timezone is a string somebody typed once. An unknown one would make
 * `Intl` throw and take the whole run with it, so it falls back to the app's
 * own zone instead.
 */
const timeZoneOf = (candidate: string | undefined, fallback: string): string => {
  if (!candidate) return fallback;

  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate });
    return candidate;
  } catch {
    return fallback;
  }
};

export interface DigestRunStats {
  sent: number;
  emailed: number;
  failed: number;
  skipped: {
    outsideHour: number;
    disabled: number;
    alreadySent: number;
    nothingToday: number;
  };
  hour: number;
  checkedAt: string;
}

/**
 * The morning digest.
 *
 * The app has to say something useful before it is opened, and the free hosting
 * this runs on sleeps, so the work is triggered from outside: a scheduled
 * worker calls `POST /api/v1/digest/run` every hour, and every hour the API
 * decides which timezones are at the configured local hour.
 *
 * Two rules keep it from becoming noise: a person gets at most one digest per
 * local day, and an empty day sends nothing at all.
 */
@Injectable()
export class DigestService {
  private readonly logger = new Logger(DigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService
  ) {}

  async run(now: Date = new Date()): Promise<DigestRunStats> {
    const hour = digestHour();
    const stats: DigestRunStats = {
      sent: 0,
      emailed: 0,
      failed: 0,
      skipped: { outsideHour: 0, disabled: 0, alreadySent: 0, nothingToday: 0 },
      hour,
      checkedAt: now.toISOString(),
    };

    const memberships = await this.prisma.familyMembership.findMany({
      select: {
        familyId: true,
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            timezone: true,
            notificationPreferences: true,
          },
        },
        family: { select: { timezone: true } },
      },
    });

    for (const membership of memberships) {
      const { user, familyId } = membership;

      try {
        const timeZone = timeZoneOf(
          user.timezone,
          timeZoneOf(membership.family.timezone, DEFAULT_TIME_ZONE)
        );

        // A digest at 03:00 is a bug, not a feature: only the family's own
        // morning triggers it.
        if (zonedHour(now, timeZone) !== hour) {
          stats.skipped.outsideHour += 1;
          continue;
        }

        const preferences = withNotificationDefaults(user.notificationPreferences);
        if (!preferences.dailyDigest) {
          stats.skipped.disabled += 1;
          continue;
        }

        const { start } = zonedDayBounds(now, timeZone);
        const alreadySent = await this.prisma.notification.count({
          where: {
            recipientUserId: user.id,
            type: DAILY_DIGEST_TYPE,
            createdAt: { gte: start },
          },
        });

        if (alreadySent > 0) {
          stats.skipped.alreadySent += 1;
          continue;
        }

        const digest = await this.buildFor(
          user.id,
          familyId,
          timeZone,
          user.displayName,
          now
        );

        if (!digest) {
          stats.skipped.nothingToday += 1;
          continue;
        }

        await this.notifications.create(familyId, user.id, {
          type: DAILY_DIGEST_TYPE,
          title: digest.title,
          message: digest.message,
        });

        stats.sent += 1;

        // Email is opt-in and carries only this digest — never per-action noise
        // from other family members. A failed email must not undo the in-app
        // notification, so it is counted and logged rather than thrown.
        if (preferences.email && this.mail.isConfigured && user.email) {
          try {
            const delivered = await this.mail.send(user.email, digest.email);
            if (delivered) stats.emailed += 1;
          } catch (error) {
            this.logger.warn(
              `Digest email for ${user.id} failed: ${error instanceof Error ? error.message : 'unknown error'}`
            );
          }
        }
      } catch (error) {
        // One person's failed push must not stop the rest of the families.
        stats.failed += 1;
        this.logger.warn(
          `Digest for ${user.id} failed: ${error instanceof Error ? error.message : 'unknown error'}`
        );
      }
    }

    return stats;
  }

  /** What this person would receive right now, without sending anything. */
  async preview(userId: string, familyId: string): Promise<DigestMessage | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { displayName: true, timezone: true },
    });

    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { timezone: true },
    });

    const timeZone = timeZoneOf(
      user?.timezone,
      timeZoneOf(family?.timezone, DEFAULT_TIME_ZONE)
    );

    const digest = await this.buildFor(
      userId,
      familyId,
      timeZone,
      user?.displayName ?? '',
      new Date()
    );

    return digest ? { title: digest.title, message: digest.message } : null;
  }

  private async buildFor(
    userId: string,
    familyId: string,
    timeZone: string,
    displayName: string,
    now: Date
  ): Promise<(DigestMessage & { email: MailMessage }) | null> {
    const day = zonedDayBounds(now, timeZone);

    // A task assigned to someone else is theirs to remember, but an unassigned
    // one is nobody's — so it belongs in everyone's morning.
    const mineOrNobody = [{ assigneeUserId: userId }, { assigneeUserId: null }];

    const [tasks, overdueCount, events, baby] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          familyId,
          status: { not: 'COMPLETED' },
          dueAt: { gte: day.start, lt: day.end },
          OR: mineOrNobody,
        },
        select: { title: true, dueAt: true },
        orderBy: { dueAt: 'asc' },
        take: 20,
      }),
      this.prisma.task.count({
        where: {
          familyId,
          status: { not: 'COMPLETED' },
          dueAt: { lt: day.start },
          OR: mineOrNobody,
        },
      }),
      this.prisma.calendarEvent.findMany({
        where: { familyId, startsAt: { gte: day.start, lt: day.end } },
        select: { title: true, startsAt: true, isAllDay: true },
        orderBy: { startsAt: 'asc' },
        take: 20,
      }),
      this.babyState(familyId),
    ]);

    const input: DigestInput = {
      now,
      timeZone,
      displayName,
      tasks,
      overdueCount,
      events,
      baby,
    };
    const digest = buildDigest(input);
    if (!digest) return null;

    const appUrl = (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '');

    return { ...digest, email: buildDigestEmail(input, digest, appUrl) };
  }

  /** The last feeding, or `null` when the family does not track a baby. */
  private async babyState(familyId: string): Promise<{ lastFeedingAt: Date | null } | null> {
    const profile = await this.prisma.babyProfile.findFirst({
      where: { familyId, trackingEnabled: true },
      select: { id: true },
    });

    if (!profile) return null;

    const lastFeeding = await this.prisma.babyLog.findFirst({
      where: { familyId, type: 'FEEDING' },
      select: { occurredAt: true },
      orderBy: { occurredAt: 'desc' },
    });

    return { lastFeedingAt: lastFeeding?.occurredAt ?? null };
  }
}
