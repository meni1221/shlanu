import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateEventDto, UpdateEventDto } from './dto/index';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { GoogleCalendarService } from './google-calendar.service';

@Injectable()
export class CalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly googleCalendar: GoogleCalendarService,
  ) {}

  private assertValidRange(startsAt: Date, endsAt: Date): void {
    if (endsAt.getTime() < startsAt.getTime()) {
      throw new BadRequestException('זמן הסיום חייב להיות אחרי זמן ההתחלה');
    }
  }

  async getEvents(familyId: string, start: Date, end: Date) {
    const events = await this.prisma.calendarEvent.findMany({
      where: { familyId, startsAt: { gte: start, lte: end } },
      orderBy: { startsAt: 'asc' },
      take: 500,
    });

    // A link row means the event has a mirror in the connected Google
    // calendar, so deleting it here deletes it there too. The client needs
    // to know before it asks for confirmation.
    const links =
      events.length === 0
        ? []
        : await this.prisma.googleCalendarEventLink.findMany({
            where: { eventId: { in: events.map((event) => event.id) } },
            select: { eventId: true },
          });
    const syncedIds = new Set(links.map((link) => link.eventId));

    return {
      data: events.map((event) => ({ ...event, syncedToGoogle: syncedIds.has(event.id) })),
    };
  }

  async createEvent(familyId: string, userId: string, data: CreateEventDto) {
    const startsAt = new Date(data.startsAt);
    const endsAt = new Date(data.endsAt);
    this.assertValidRange(startsAt, endsAt);

    const event = await this.prisma.calendarEvent.create({
      data: {
        familyId,
        title: data.title,
        description: data.description ?? null,
        startsAt,
        endsAt,
        isAllDay: data.isAllDay ?? false,
        timezone: data.timezone ?? 'Asia/Jerusalem',
        location: data.location ?? null,
        category: data.category ?? null,
        reminderMinutes: data.reminderMinutes === undefined ? 60 : data.reminderMinutes,
        createdByUserId: userId,
      },
    });

    this.realtime.emitEventCreated(familyId, event);
    await this.googleCalendar.pushLocalEvent(familyId, event.id);
    return { data: event };
  }

  async updateEvent(familyId: string, eventId: string, data: UpdateEventDto) {
    const update: Prisma.CalendarEventUncheckedUpdateInput = { ...data };

    if (data.startsAt !== undefined) {
      update.startsAt = new Date(data.startsAt);
    }
    if (data.endsAt !== undefined) {
      update.endsAt = new Date(data.endsAt);
    }

    if (data.startsAt !== undefined || data.endsAt !== undefined) {
      const existing = await this.prisma.calendarEvent.findFirst({
        where: { id: eventId, familyId },
      });
      if (!existing) {
        throw new NotFoundException('אירוע לא נמצא');
      }
      const effectiveStart = (update.startsAt as Date | undefined) ?? existing.startsAt;
      const effectiveEnd = (update.endsAt as Date | undefined) ?? existing.endsAt;
      this.assertValidRange(effectiveStart, effectiveEnd);
    }

    // Moving the event or changing its reminder re-arms the reminder, so the
    // new time gets its own heads-up instead of inheriting the old stamp.
    if (data.startsAt !== undefined || data.reminderMinutes !== undefined) {
      update.reminderSentAt = null;
    }

    const { count } = await this.prisma.calendarEvent.updateMany({
      where: { id: eventId, familyId },
      data: update,
    });

    if (count === 0) {
      throw new NotFoundException('אירוע לא נמצא');
    }

    const event = await this.prisma.calendarEvent.findUniqueOrThrow({ where: { id: eventId } });
    this.realtime.emitEventUpdated(familyId, event);
    await this.googleCalendar.pushLocalEvent(familyId, event.id);
    return { data: event };
  }

  async deleteEvent(familyId: string, eventId: string) {
    const existing = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, familyId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('אירוע לא נמצא');
    }

    await this.googleCalendar.removeLocalEvent(familyId, eventId);

    const { count } = await this.prisma.calendarEvent.deleteMany({
      where: { id: eventId, familyId },
    });

    if (count === 0) {
      throw new NotFoundException('אירוע לא נמצא');
    }

    this.realtime.emitEventDeleted(familyId, eventId);
    return { success: true };
  }
}
