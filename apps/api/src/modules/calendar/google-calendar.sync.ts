import { BadGatewayException, Logger } from '@nestjs/common';
import type { CalendarEvent, GoogleCalendarConnection } from '@prisma/client';
import { KeyedLock } from '../../concurrency/keyed-lock';
import { PrismaService } from '../../database/prisma.service';
import { GoogleApiError, GoogleCalendarClient, SyncTokenExpiredError } from './google-calendar.client';
import { GoogleCalendarConnectionStore } from './google-calendar.connection';
import {
  GOOGLE_CALENDAR_API,
  GOOGLE_DEFAULT_TIME_ZONE,
  GOOGLE_MESSAGES,
  GOOGLE_PUSH_BATCH,
  GOOGLE_SYNC_PAGE_SIZE,
  SYNC_FUTURE_DAYS,
  SYNC_PAST_DAYS,
} from './google-calendar.constants';
import { mapGoogleEvent, toGoogleEvent } from './google-calendar.events';
import type { GoogleCalendarSyncResult, GoogleEvent } from './google-calendar.types';

/**
 * The two-way sync itself: push local events Google has not seen, pull
 * Google changes (incrementally when a sync token exists), and mirror
 * single local creates/deletes as they happen. All entry points run under
 * the per-family lock the service owns, so a manual sync, the periodic run
 * and a live push can never interleave for one family.
 */
export class GoogleCalendarSyncEngine {
  constructor(
    private readonly prisma: PrismaService,
    private readonly client: GoogleCalendarClient,
    private readonly connections: GoogleCalendarConnectionStore,
    private readonly locks: KeyedLock,
    private readonly logger: Logger
  ) {}

  /** Pushes one local change to the connected Google calendar. Never throws. */
  async pushLocalEvent(familyId: string, eventId: string): Promise<void> {
    try {
      const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
      if (!connection) return;

      await this.locks.run(familyId, async () => {
        const latest = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
        if (!latest) return;

        const event = await this.prisma.calendarEvent.findFirst({ where: { id: eventId, familyId } });
        if (!event) return;

        await this.upsertGoogleEvent(latest, event);
      });
    } catch (error) {
      this.logger.warn(
        `Google Calendar push for event ${eventId} failed: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }
  }

  /** Deletes a local event's Google mirror before the local row goes away. Never throws. */
  async removeLocalEvent(familyId: string, eventId: string): Promise<void> {
    try {
      const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
      if (!connection) return;

      await this.locks.run(familyId, async () => {
        const latest = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
        if (!latest) return;

        const link = await this.prisma.googleCalendarEventLink.findUnique({
          where: { connectionId_eventId: { connectionId: latest.id, eventId } },
        });
        if (!link) return;

        const token = await this.connections.accessTokenFor(latest);
        try {
          await this.client.googleRequest(
            `${GOOGLE_CALENDAR_API}/${encodeURIComponent(latest.calendarId)}/events/${encodeURIComponent(link.googleEventId)}`,
            token,
            { method: 'DELETE' }
          );
        } catch (error) {
          if (!(error instanceof GoogleApiError) || (error.status !== 404 && error.status !== 410)) {
            throw error;
          }
        }
        await this.prisma.googleCalendarEventLink.delete({ where: { id: link.id } }).catch(() => undefined);
      });
    } catch (error) {
      this.logger.warn(
        `Google Calendar delete for event ${eventId} failed: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }
  }

  async sync(
    familyId: string,
    connection: GoogleCalendarConnection
  ): Promise<GoogleCalendarSyncResult> {
    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { timezone: true },
    });
    const fallbackTimeZone = family?.timezone ?? GOOGLE_DEFAULT_TIME_ZONE;

    // 1. Push local events that were created before the connection existed.
    const localEvents = await this.prisma.calendarEvent.findMany({
      where: {
        familyId,
        source: 'SHLANU',
        googleEventLinks: { none: { connectionId: connection.id } },
      },
      orderBy: { startsAt: 'asc' },
      take: GOOGLE_PUSH_BATCH,
    });

    let pushed = 0;
    let accessToken = await this.connections.accessTokenFor(connection);
    for (const event of localEvents) {
      accessToken = await this.upsertGoogleEvent(connection, event, accessToken);
      pushed += 1;
    }

    // 2. Pull Google changes, using the incremental sync token when Google gave one.
    let pulled = 0;
    let updated = 0;
    let deleted = 0;
    let syncToken = connection.syncToken;
    const now = new Date();
    const timeMin = new Date(now.getTime() - SYNC_PAST_DAYS * 86_400_000);
    const timeMax = new Date(now.getTime() + SYNC_FUTURE_DAYS * 86_400_000);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      let pageToken: string | undefined;
      let nextSyncToken: string | undefined;

      try {
        do {
          const params = new URLSearchParams({
            maxResults: GOOGLE_SYNC_PAGE_SIZE,
            showDeleted: 'true',
            singleEvents: 'true',
          });
          if (syncToken) {
            params.set('syncToken', syncToken);
          } else {
            params.set('timeMin', timeMin.toISOString());
            params.set('timeMax', timeMax.toISOString());
            params.set('orderBy', 'startTime');
          }
          if (pageToken) params.set('pageToken', pageToken);

          const page = await this.client.listGoogleEvents(connection.calendarId, params, accessToken);
          for (const item of page.items ?? []) {
            const outcome = await this.applyGoogleEvent(
              familyId,
              connection,
              item,
              fallbackTimeZone
            );
            if (outcome === 'pulled') pulled += 1;
            if (outcome === 'updated') updated += 1;
            if (outcome === 'deleted') deleted += 1;
          }

          pageToken = page.nextPageToken;
          nextSyncToken = page.nextSyncToken;
        } while (pageToken);
      } catch (error) {
        if (error instanceof SyncTokenExpiredError && attempt === 0 && syncToken) {
          syncToken = null;
          await this.prisma.googleCalendarConnection.update({
            where: { id: connection.id },
            data: { syncToken: null },
          });
          continue;
        }
        throw error;
      }

      const lastSyncedAt = new Date();
      await this.prisma.googleCalendarConnection.update({
        where: { id: connection.id },
        data: { syncToken: nextSyncToken ?? null, lastSyncedAt },
      });
      return {
        pushed,
        pulled,
        updated,
        deleted,
        lastSyncedAt: lastSyncedAt.toISOString(),
      };
    }

    throw new BadGatewayException(GOOGLE_MESSAGES.syncFailed);
  }

  /** Returns a sentinel outcome; a 410 on an incremental token restarts a full pull. */
  private async applyGoogleEvent(
    familyId: string,
    connection: GoogleCalendarConnection,
    item: GoogleEvent,
    fallbackTimeZone: string
  ): Promise<'pulled' | 'updated' | 'deleted' | 'skipped'> {
    if (item.extendedProperties?.private?.shlanuEventId) {
      return 'skipped';
    }

    const link = await this.prisma.googleCalendarEventLink.findUnique({
      where: {
        connectionId_googleEventId: { connectionId: connection.id, googleEventId: item.id },
      },
    });

    if (item.status === 'cancelled') {
      if (!link) return 'skipped';
      await this.prisma.calendarEvent.deleteMany({ where: { id: link.eventId, familyId } });
      await this.prisma.googleCalendarEventLink.deleteMany({ where: { id: link.id } });
      return 'deleted';
    }

    const mapped = mapGoogleEvent(item, fallbackTimeZone);
    if (!mapped) return 'skipped';

    if (link) {
      const { count } = await this.prisma.calendarEvent.updateMany({
        where: { id: link.eventId, familyId },
        data: mapped,
      });
      if (count > 0) return 'updated';

      await this.prisma.googleCalendarEventLink.deleteMany({ where: { id: link.id } });
    }

    const created = await this.prisma.calendarEvent.create({
      data: {
        familyId,
        ...mapped,
        category: null,
        source: 'GOOGLE',
        createdByUserId: connection.connectedByUserId,
      },
    });
    await this.prisma.googleCalendarEventLink.create({
      data: { connectionId: connection.id, eventId: created.id, googleEventId: item.id },
    });
    return 'pulled';
  }

  private async upsertGoogleEvent(
    connection: GoogleCalendarConnection,
    event: CalendarEvent,
    knownToken?: string
  ): Promise<string> {
    const token = knownToken ?? (await this.connections.accessTokenFor(connection));
    const calendarId = encodeURIComponent(connection.calendarId);
    const body = JSON.stringify(toGoogleEvent(event));
    const link = await this.prisma.googleCalendarEventLink.findUnique({
      where: { connectionId_eventId: { connectionId: connection.id, eventId: event.id } },
    });

    if (link) {
      try {
        await this.client.googleRequest(
          `${GOOGLE_CALENDAR_API}/${calendarId}/events/${encodeURIComponent(link.googleEventId)}`,
          token,
          { method: 'PATCH', body }
        );
        return token;
      } catch (error) {
        if (!(error instanceof GoogleApiError) || (error.status !== 404 && error.status !== 410)) {
          throw error;
        }
        await this.prisma.googleCalendarEventLink.delete({ where: { id: link.id } }).catch(() => undefined);
      }
    }

    const created = await this.client.googleRequest<{ id: string }>(
      `${GOOGLE_CALENDAR_API}/${calendarId}/events`,
      token,
      { method: 'POST', body }
    );
    await this.prisma.googleCalendarEventLink.create({
      data: { connectionId: connection.id, eventId: event.id, googleEventId: created.id },
    });
    return token;
  }

}
