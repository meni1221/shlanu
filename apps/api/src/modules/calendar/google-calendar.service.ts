import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { CalendarEvent, GoogleCalendarConnection } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  decryptToken,
  encryptToken,
  signOAuthState,
  verifyOAuthState,
} from './google-calendar.crypto';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars';
const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.events openid email';

const STATE_TTL_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;
const REQUEST_RETRY_MS = 1000;
const SYNC_PAST_DAYS = 180;
const SYNC_FUTURE_DAYS = 365;

interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  id_token?: string;
  scope?: string;
}

export interface GoogleSignupTokens {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  idToken?: string;
  grantedScope: string;
}

const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

interface GoogleEventDateTime {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}

interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: GoogleEventDateTime;
  end?: GoogleEventDateTime;
  extendedProperties?: { private?: Record<string, string> };
}

interface GoogleEventsPage {
  items?: GoogleEvent[];
  nextPageToken?: string;
  nextSyncToken?: string;
}

export interface GoogleCalendarSyncResult {
  pushed: number;
  pulled: number;
  updated: number;
  deleted: number;
  lastSyncedAt: string;
}

export interface GoogleCalendarPeriodicSyncResult {
  /** Connections that were due and synced cleanly. */
  synced: number;
  /** Connections that were due but failed; the next run retries them. */
  failed: number;
}

/**
 * How stale a connection may get before the periodic run syncs it. The
 * Worker ticks every fifteen minutes; a slightly shorter window keeps a
 * connection from skipping a tick just because the last manual sync landed
 * a minute after the previous one.
 */
export const PERIODIC_SYNC_STALE_MS = 10 * 60_000;

/** Cap per run, so one tick stays short however many families connect. */
export const PERIODIC_SYNC_BATCH = 50;

class GoogleApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'GoogleApiError';
  }
}

const config = (): GoogleOAuthConfig | null => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const apiUrl = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
  const redirectUri =
    process.env.GOOGLE_CALENDAR_REDIRECT_URI ?? `${apiUrl}/api/v1/calendar/google/callback`;

  return { clientId, clientSecret, redirectUri };
};

const frontendUrl = (): string =>
  (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '');

const dateOnly = (value: Date): string => value.toISOString().slice(0, 10);

const toGoogleEvent = (event: CalendarEvent) => {
  const allDayStart = dateOnly(event.startsAt);
  let allDayEnd = dateOnly(event.endsAt);
  if (event.isAllDay && allDayEnd <= allDayStart) {
    allDayEnd = dateOnly(new Date(event.startsAt.getTime() + 24 * 60 * 60 * 1000));
  }

  return {
    summary: event.title,
    description: event.description ?? undefined,
    location: event.location ?? undefined,
    start: event.isAllDay
      ? { date: allDayStart }
      : { dateTime: event.startsAt.toISOString(), timeZone: event.timezone },
    end: event.isAllDay
      ? { date: allDayEnd }
      : { dateTime: event.endsAt.toISOString(), timeZone: event.timezone },
    extendedProperties: { private: { shlanuEventId: event.id } },
  };
};

interface MappedGoogleEvent {
  title: string;
  description: string | null;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  isAllDay: boolean;
  timezone: string;
}

const mapGoogleEvent = (item: GoogleEvent, fallbackTimeZone: string): MappedGoogleEvent | null => {
  const start = item.start;
  if (!start?.date && !start?.dateTime) return null;

  const allDay = Boolean(start.date);
  const startsAt = allDay ? new Date(`${start.date}T00:00:00.000Z`) : new Date(start.dateTime ?? '');
  if (Number.isNaN(startsAt.getTime())) return null;

  const endDate = item.end?.date ? new Date(`${item.end.date}T00:00:00.000Z`) : null;
  const endDateTime = item.end?.dateTime ? new Date(item.end.dateTime) : null;
  let endsAt = endDate ?? endDateTime ?? new Date(startsAt.getTime() + (allDay ? 86_400_000 : 3_600_000));
  if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() < startsAt.getTime()) {
    endsAt = new Date(startsAt.getTime() + (allDay ? 86_400_000 : 3_600_000));
  }

  return {
    title: item.summary?.trim() || 'אירוע מ-Google',
    description: item.description ?? null,
    location: item.location ?? null,
    startsAt,
    endsAt,
    isAllDay: allDay,
    timezone: start.timeZone ?? fallbackTimeZone,
  };
};

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);
  private readonly locks = new Map<string, Promise<void>>();

  constructor(private readonly prisma: PrismaService) {}

  async getStatus(familyId: string, userId: string) {
    const [connection, membership] = await Promise.all([
      this.prisma.googleCalendarConnection.findUnique({ where: { familyId } }),
      this.prisma.familyMembership.findFirst({
        where: { familyId, userId },
        select: { role: true },
      }),
    ]);

    return {
      data: {
        configured: Boolean(config()),
        connected: Boolean(connection),
        canManage: membership?.role === 'OWNER',
        accountEmail: connection?.accountEmail ?? null,
        calendarId: connection?.calendarId ?? null,
        lastSyncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
      },
    };
  }

  async beginConnect(familyId: string, userId: string) {
    const oauth = config();
    if (!oauth) {
      throw new ServiceUnavailableException('חיבור ליומן Google אינו מוגדר בשרת');
    }
    await this.assertOwner(familyId, userId);

    const state = signOAuthState(
      { familyId, userId, exp: Date.now() + STATE_TTL_MS },
      oauth.clientSecret
    );
    const params = new URLSearchParams({
      client_id: oauth.clientId,
      redirect_uri: oauth.redirectUri,
      response_type: 'code',
      scope: GOOGLE_SCOPE,
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: 'consent',
      state,
    });

    return { data: { url: `${GOOGLE_AUTH_URL}?${params.toString()}` } };
  }

  /** Handles Google's redirect and always returns the frontend URL to land on. */
  async handleCallback(code: string | undefined, state: string | undefined, error?: string): Promise<string> {
    const target = (query: Record<string, string>) =>
      `${frontendUrl()}/app/calendar?${new URLSearchParams(query).toString()}`;

    if (error) return target({ google: 'error', reason: error });
    if (!code || !state) return target({ google: 'error', reason: 'missing_code' });

    const oauth = config();
    if (!oauth) return target({ google: 'error', reason: 'not_configured' });

    const verified = verifyOAuthState(state, oauth.clientSecret);
    if (!verified) return target({ google: 'error', reason: 'invalid_state' });

    try {
      await this.assertOwner(verified.familyId, verified.userId);
    } catch {
      return target({ google: 'error', reason: 'forbidden' });
    }

    try {
      const tokens = await this.exchangeCode(code, oauth);
      if (!tokens.refresh_token) {
        const existing = await this.prisma.googleCalendarConnection.findUnique({
          where: { familyId: verified.familyId },
          select: { refreshTokenEncrypted: true },
        });
        if (!existing?.refreshTokenEncrypted) {
          return target({ google: 'error', reason: 'no_refresh_token' });
        }
      }

      const accountEmail = await this.fetchAccountEmail(tokens.access_token);
      const tokenExpiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000);
      const accessTokenEncrypted = encryptToken(tokens.access_token, oauth.clientSecret);
      const refreshTokenEncrypted = tokens.refresh_token
        ? encryptToken(tokens.refresh_token, oauth.clientSecret)
        : undefined;

      await this.prisma.googleCalendarConnection.upsert({
        where: { familyId: verified.familyId },
        create: {
          familyId: verified.familyId,
          connectedByUserId: verified.userId,
          accountEmail,
          calendarId: 'primary',
          accessTokenEncrypted,
          refreshTokenEncrypted: refreshTokenEncrypted ?? null,
          tokenExpiresAt,
        },
        update: {
          connectedByUserId: verified.userId,
          accountEmail,
          calendarId: 'primary',
          accessTokenEncrypted,
          ...(refreshTokenEncrypted ? { refreshTokenEncrypted } : {}),
          tokenExpiresAt,
          // A fresh OAuth grant redoes the full pull once.
          syncToken: null,
        },
      });

      return target({ google: 'connected' });
    } catch (err) {
      this.logger.warn(
        `Google Calendar OAuth callback failed: ${err instanceof Error ? err.message : 'unknown error'}`
      );
      return target({ google: 'error', reason: 'exchange_failed' });
    }
  }

  /**
   * Exchanges the authorization code from the sign-up consent screen. The
   * popup flow Google Identity Services runs uses the literal `postmessage`
   * redirect, so no extra redirect URI needs registering for sign-up.
   */
  async exchangeSignupCode(code: string): Promise<GoogleSignupTokens> {
    const oauth = config();
    if (!oauth) {
      throw new ServiceUnavailableException('התחברות עם Google אינה מוגדרת בשרת');
    }
    const tokens = await this.requestTokens({
      grant_type: 'authorization_code',
      code,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      redirect_uri: 'postmessage',
    });
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresIn: tokens.expires_in,
      idToken: tokens.id_token,
      grantedScope: tokens.scope ?? '',
    };
  }

  /**
   * Connects the calendar from tokens granted at sign-up, so the family is
   * synced from the first minute instead of a separate connect step later.
   * Returns false — without failing the sign-up — when the user declined the
   * calendar scope, is not the family owner, or Google sent no refresh token
   * and no earlier connection exists to keep.
   */
  async connectFromSignup(
    familyId: string,
    userId: string,
    accountEmail: string,
    tokens: GoogleSignupTokens
  ): Promise<boolean> {
    const oauth = config();
    if (!oauth || !tokens.grantedScope.split(' ').includes(CALENDAR_SCOPE)) {
      return false;
    }
    try {
      await this.assertOwner(familyId, userId);
    } catch {
      return false;
    }

    const existing = await this.prisma.googleCalendarConnection.findUnique({
      where: { familyId },
      select: { refreshTokenEncrypted: true },
    });
    if (!tokens.refreshToken && !existing?.refreshTokenEncrypted) {
      return false;
    }

    const tokenExpiresAt = new Date(Date.now() + (tokens.expiresIn ?? 3600) * 1000);
    const accessTokenEncrypted = encryptToken(tokens.accessToken, oauth.clientSecret);
    const refreshTokenEncrypted = tokens.refreshToken
      ? encryptToken(tokens.refreshToken, oauth.clientSecret)
      : undefined;

    await this.prisma.googleCalendarConnection.upsert({
      where: { familyId },
      create: {
        familyId,
        connectedByUserId: userId,
        accountEmail,
        calendarId: 'primary',
        accessTokenEncrypted,
        refreshTokenEncrypted: refreshTokenEncrypted ?? null,
        tokenExpiresAt,
      },
      update: {
        connectedByUserId: userId,
        accountEmail,
        calendarId: 'primary',
        accessTokenEncrypted,
        ...(refreshTokenEncrypted ? { refreshTokenEncrypted } : {}),
        tokenExpiresAt,
        syncToken: null,
      },
    });

    // First sync in the background: sign-up must not wait on Google, and a
    // sync failure leaves a connected calendar the owner can retry manually.
    void this.syncNow(familyId, userId).catch((error: unknown) => {
      this.logger.warn(
        `Initial Google Calendar sync after sign-up failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`
      );
    });
    return true;
  }

  async disconnect(familyId: string, userId: string) {
    await this.assertOwner(familyId, userId);
    await this.prisma.googleCalendarConnection.deleteMany({ where: { familyId } });
    return { success: true };
  }

  async syncNow(familyId: string, userId: string): Promise<{ data: GoogleCalendarSyncResult }> {
    const oauth = config();
    if (!oauth) {
      throw new ServiceUnavailableException('חיבור ליומן Google אינו מוגדר בשרת');
    }
    await this.assertOwner(familyId, userId);

    return this.withLock(familyId, async () => {
      const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
      if (!connection) {
        throw new BadRequestException('יומן Google אינו מחובר');
      }
      return { data: await this.doSync(familyId, connection) };
    });
  }

  /**
   * Syncs every connection that has gone stale, oldest first.
   *
   * Called by the Cloudflare Worker cron every fifteen minutes, so changes
   * made in Google appear here on their own instead of waiting for someone
   * to tap "Sync now". One family's failure (a revoked token, a Google
   * outage) is logged and counted, never allowed to stop the rest, and the
   * connection keeps its old `lastSyncedAt` so the next tick retries it.
   */
  async syncDueConnections(
    now: Date = new Date()
  ): Promise<GoogleCalendarPeriodicSyncResult> {
    if (!config()) return { synced: 0, failed: 0 };

    const staleBefore = new Date(now.getTime() - PERIODIC_SYNC_STALE_MS);
    const due = await this.prisma.googleCalendarConnection.findMany({
      where: {
        OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: staleBefore } }],
      },
      orderBy: { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
      take: PERIODIC_SYNC_BATCH,
    });

    let synced = 0;
    let failed = 0;
    for (const connection of due) {
      try {
        let didSync = false;
        await this.withLock(connection.familyId, async () => {
          // Re-read inside the lock: a manual sync may have just finished,
          // or the owner may have disconnected since the query above.
          const latest = await this.prisma.googleCalendarConnection.findUnique({
            where: { familyId: connection.familyId },
          });
          if (!latest) return;
          if (latest.lastSyncedAt && latest.lastSyncedAt >= staleBefore) return;
          await this.doSync(connection.familyId, latest);
          didSync = true;
        });
        if (didSync) synced += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(
          `Periodic Google Calendar sync for family ${connection.familyId} failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`
        );
      }
    }

    return { synced, failed };
  }

  /** Pushes one local change to the connected Google calendar. Never throws. */
  async pushLocalEvent(familyId: string, eventId: string): Promise<void> {
    try {
      const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
      if (!connection) return;

      await this.withLock(familyId, async () => {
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

      await this.withLock(familyId, async () => {
        const latest = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
        if (!latest) return;

        const link = await this.prisma.googleCalendarEventLink.findUnique({
          where: { connectionId_eventId: { connectionId: latest.id, eventId } },
        });
        if (!link) return;

        const token = await this.accessTokenFor(latest);
        try {
          await this.googleRequest(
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

  private async doSync(
    familyId: string,
    connection: GoogleCalendarConnection
  ): Promise<GoogleCalendarSyncResult> {
    const family = await this.prisma.family.findUnique({
      where: { id: familyId },
      select: { timezone: true },
    });
    const fallbackTimeZone = family?.timezone ?? 'Asia/Jerusalem';

    // 1. Push local events that were created before the connection existed.
    const localEvents = await this.prisma.calendarEvent.findMany({
      where: {
        familyId,
        source: 'SHLANU',
        googleEventLinks: { none: { connectionId: connection.id } },
      },
      orderBy: { startsAt: 'asc' },
      take: 500,
    });

    let pushed = 0;
    let accessToken = await this.accessTokenFor(connection);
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
            maxResults: '250',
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

          const page = await this.listGoogleEvents(connection.calendarId, params, accessToken);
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

    throw new BadGatewayException('סנכרון יומן Google נכשל');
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
    const token = knownToken ?? (await this.accessTokenFor(connection));
    const calendarId = encodeURIComponent(connection.calendarId);
    const body = JSON.stringify(toGoogleEvent(event));
    const link = await this.prisma.googleCalendarEventLink.findUnique({
      where: { connectionId_eventId: { connectionId: connection.id, eventId: event.id } },
    });

    if (link) {
      try {
        await this.googleRequest(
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

    const created = await this.googleRequest<{ id: string }>(
      `${GOOGLE_CALENDAR_API}/${calendarId}/events`,
      token,
      { method: 'POST', body }
    );
    await this.prisma.googleCalendarEventLink.create({
      data: { connectionId: connection.id, eventId: event.id, googleEventId: created.id },
    });
    return token;
  }

  /** A 410 from Google means the sync token expired; the caller retries a full sync. */
  private async listGoogleEvents(
    calendarId: string,
    params: URLSearchParams,
    token: string
  ): Promise<GoogleEventsPage> {
    try {
      return await this.googleRequest<GoogleEventsPage>(
        `${GOOGLE_CALENDAR_API}/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
        token
      );
    } catch (error) {
      if (error instanceof GoogleApiError && error.status === 410) {
        // The incremental token expired; the caller restarts with a full pull.
        throw new SyncTokenExpiredError();
      }
      throw error;
    }
  }

  private async accessTokenFor(connection: GoogleCalendarConnection): Promise<string> {
    const oauth = config();
    if (!oauth) throw new ServiceUnavailableException('חיבור ליומן Google אינו מוגדר בשרת');

    if (connection.tokenExpiresAt.getTime() > Date.now() + 60_000) {
      try {
        return decryptToken(connection.accessTokenEncrypted, oauth.clientSecret);
      } catch {
        throw new ConflictException('החיבור ליומן Google פג — יש לחבר מחדש');
      }
    }

    if (!connection.refreshTokenEncrypted) {
      throw new ConflictException('החיבור ליומן Google פג — יש לחבר מחדש');
    }

    let refreshToken: string;
    try {
      refreshToken = decryptToken(connection.refreshTokenEncrypted, oauth.clientSecret);
    } catch {
      throw new ConflictException('החיבור ליומן Google פג — יש לחבר מחדש');
    }

    const tokens = await this.requestTokens({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
    });

    const tokenExpiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000);
    const accessTokenEncrypted = encryptToken(tokens.access_token, oauth.clientSecret);
    const refreshTokenEncrypted = tokens.refresh_token
      ? encryptToken(tokens.refresh_token, oauth.clientSecret)
      : connection.refreshTokenEncrypted;

    await this.prisma.googleCalendarConnection.update({
      where: { id: connection.id },
      data: { accessTokenEncrypted, refreshTokenEncrypted, tokenExpiresAt },
    });
    connection.accessTokenEncrypted = accessTokenEncrypted;
    connection.refreshTokenEncrypted = refreshTokenEncrypted;
    connection.tokenExpiresAt = tokenExpiresAt;
    return tokens.access_token;
  }

  private async exchangeCode(code: string, oauth: GoogleOAuthConfig): Promise<GoogleTokenResponse> {
    return this.requestTokens({
      grant_type: 'authorization_code',
      code,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      redirect_uri: oauth.redirectUri,
    });
  }

  private async requestTokens(params: Record<string, string>): Promise<GoogleTokenResponse> {
    const response = await this.fetchWithTimeout(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    });
    if (!response.ok) {
      throw new Error(`token endpoint answered ${response.status}`);
    }
    return (await response.json()) as GoogleTokenResponse;
  }

  private async fetchAccountEmail(accessToken: string): Promise<string | null> {
    try {
      const response = await this.fetchWithTimeout(GOOGLE_USERINFO_URL, {
        headers: { authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) return null;
      const profile = (await response.json()) as { email?: string };
      return profile.email ?? null;
    } catch {
      return null;
    }
  }

  private async googleRequest<T = unknown>(
    url: string,
    accessToken: string,
    init: { method?: string; body?: string } = {}
  ): Promise<T> {
    let response = await this.fetchWithTimeout(url, {
      method: init.method ?? 'GET',
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(init.body ? { 'content-type': 'application/json' } : {}),
      },
      body: init.body,
    });

    // One retry after a transient failure; a 401 is not retried here because
    // the caller refreshes the token before making the request.
    if (response.status >= 500) {
      await new Promise((resolve) => setTimeout(resolve, REQUEST_RETRY_MS));
      response = await this.fetchWithTimeout(url, {
        method: init.method ?? 'GET',
        headers: {
          authorization: `Bearer ${accessToken}`,
          ...(init.body ? { 'content-type': 'application/json' } : {}),
        },
        body: init.body,
      });
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new GoogleApiError(response.status, text.slice(0, 300) || `Google API ${response.status}`);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private async assertOwner(familyId: string, userId: string): Promise<void> {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { role: true },
    });
    if (!membership || membership.role !== 'OWNER') {
      throw new ForbiddenException('רק בעל/ת המשפחה יכול/ה לחבר את יומן Google');
    }
  }

  private async withLock<T>(familyId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(familyId) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = previous.then(() => current);
    this.locks.set(familyId, queued);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.locks.get(familyId) === queued) {
        this.locks.delete(familyId);
      }
    }
  }
}

class SyncTokenExpiredError extends Error {
  constructor() {
    super('Google sync token expired');
    this.name = 'SyncTokenExpiredError';
  }
}
