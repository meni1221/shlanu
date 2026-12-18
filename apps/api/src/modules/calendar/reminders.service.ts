import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { buildReminderMessage, isReminderDue, REMINDER_GRACE_MS } from './event-reminders';

/** The longest reminder offset, so the scan window covers every option. */
const MAX_REMINDER_MINUTES = 1440;

/**
 * Sends event reminders that fell due.
 *
 * The API's free hosting sleeps, so this runs from outside: the Cloudflare
 * Worker cron calls `POST /api/v1/calendar/reminders/run` every five minutes
 * (the same clock that triggers the morning digest hourly). Each reminder is
 * claimed by stamping `reminderSentAt` before notifying, so overlapping or
 * repeated runs never send it twice. Delivery itself goes through the
 * notifications service: an in-app notification for every family member, and
 * Web Push for those who left the event-reminder switch on.
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async run(now: Date = new Date()) {
    const candidates = await this.prisma.calendarEvent.findMany({
      where: {
        reminderMinutes: { not: null },
        reminderSentAt: null,
        startsAt: {
          gte: new Date(now.getTime() - REMINDER_GRACE_MS),
          lte: new Date(now.getTime() + MAX_REMINDER_MINUTES * 60_000),
        },
      },
      orderBy: { startsAt: 'asc' },
      take: 200,
    });

    let sent = 0;
    for (const event of candidates) {
      if (!isReminderDue(event, now)) continue;

      // Claim first: only the run that stamps the row may notify.
      const { count } = await this.prisma.calendarEvent.updateMany({
        where: { id: event.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (count === 0) continue;

      const members = await this.prisma.familyMembership.findMany({
        where: { familyId: event.familyId },
        select: { userId: true },
      });
      const { title, message } = buildReminderMessage(event);
      for (const member of members) {
        await this.notifications.create(event.familyId, member.userId, {
          type: 'EVENT_REMINDER',
          title,
          message,
          relatedEntityType: 'CalendarEvent',
          relatedEntityId: event.id,
        });
      }
      sent += 1;
      this.logger.log(`event reminder sent for ${event.id} to ${members.length} members`);
    }

    return { sent, scanned: candidates.length };
  }
}
