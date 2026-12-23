import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { KeyedLock } from '../../concurrency/keyed-lock';
import { PrismaService } from '../../database/prisma.service';
import { GoogleCalendarClient } from './google-calendar.client';
import { frontendUrl, googleOAuthConfig } from './google-calendar.config';
import { GoogleCalendarConnectionStore } from './google-calendar.connection';
import {
  CALENDAR_SCOPE,
  GOOGLE_AUTH_URL,
  GOOGLE_MESSAGES,
  GOOGLE_SCOPE,
  PERIODIC_SYNC_BATCH,
  PERIODIC_SYNC_STALE_MS,
  STATE_TTL_MS,
} from './google-calendar.constants';
import {
  createOAuthNonce,
  hashOAuthNonce,
  oauthNonceMatches,
  signOAuthState,
  verifyOAuthState,
} from './google-calendar.crypto';
import { GoogleCalendarSyncEngine } from './google-calendar.sync';
import type { GoogleCalendarConnection } from '@prisma/client';
import type {
  GoogleCalendarPeriodicSyncResult,
  GoogleCalendarSyncResult,
  GoogleSignupTokens,
} from './google-calendar.types';

export { PERIODIC_SYNC_BATCH, PERIODIC_SYNC_STALE_MS, STATE_NONCE_COOKIE, STATE_TTL_MS } from './google-calendar.constants';
export type {
  GoogleCalendarPeriodicSyncResult,
  GoogleCalendarSyncResult,
  GoogleSignupTokens,
} from './google-calendar.types';

/**
 * Google Calendar sync for one family: OAuth connect, a two-way sync
 * (push local events, pull Google changes) and the periodic run.
 *
 * The pieces live beside this file: constants and texts in
 * `google-calendar.constants.ts`, wire shapes in `google-calendar.types.ts`,
 * event translation in `google-calendar.events.ts`, HTTP in
 * `google-calendar.client.ts` and token persistence in
 * `google-calendar.connection.ts`. This class keeps the orchestration and
 * the public API the controllers and tests use.
 */
@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);
  private readonly locks = new KeyedLock();
  private readonly client = new GoogleCalendarClient();
  private readonly connections: GoogleCalendarConnectionStore;
  private readonly syncEngine: GoogleCalendarSyncEngine;

  constructor(private readonly prisma: PrismaService) {
    this.connections = new GoogleCalendarConnectionStore(prisma, this.client);
    this.syncEngine = new GoogleCalendarSyncEngine(
      prisma,
      this.client,
      this.connections,
      this.locks,
      this.logger
    );
  }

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
        configured: Boolean(googleOAuthConfig()),
        connected: Boolean(connection),
        canManage: membership?.role === 'OWNER',
        accountEmail: connection?.accountEmail ?? null,
        calendarId: connection?.calendarId ?? null,
        lastSyncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
      },
    };
  }

  async beginConnect(familyId: string, userId: string) {
    const oauth = googleOAuthConfig();
    if (!oauth) {
      throw new ServiceUnavailableException(GOOGLE_MESSAGES.notConfigured);
    }
    await this.assertOwner(familyId, userId);

    const nonce = createOAuthNonce();
    const state = signOAuthState(
      { familyId, userId, exp: Date.now() + STATE_TTL_MS, nonceHash: hashOAuthNonce(nonce) },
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

    return { data: { url: `${GOOGLE_AUTH_URL}?${params.toString()}` }, nonce };
  }

  /** Handles Google's redirect and always returns the frontend URL to land on. */
  async handleCallback(code: string | undefined, state: string | undefined, error?: string, nonce?: string): Promise<string> {
    const target = (query: Record<string, string>) =>
      `${frontendUrl()}/app/calendar?${new URLSearchParams(query).toString()}`;

    if (error) return target({ google: 'error', reason: error });
    if (!code || !state) return target({ google: 'error', reason: 'missing_code' });

    const oauth = googleOAuthConfig();
    if (!oauth) return target({ google: 'error', reason: 'not_configured' });

    const verified = verifyOAuthState(state, oauth.clientSecret);
    if (!verified || !oauthNonceMatches(nonce, verified.nonceHash)) {
      return target({ google: 'error', reason: 'invalid_state' });
    }

    try {
      await this.assertOwner(verified.familyId, verified.userId);
    } catch {
      return target({ google: 'error', reason: 'forbidden' });
    }

    try {
      const tokens = await this.client.exchangeCode(code, oauth);
      if (!tokens.refresh_token && !(await this.connections.hasStoredRefreshToken(verified.familyId))) {
        return target({ google: 'error', reason: 'no_refresh_token' });
      }

      const accountEmail = await this.client.fetchAccountEmail(tokens.access_token);
      await this.connections.saveConnection({
        familyId: verified.familyId,
        userId: verified.userId,
        accountEmail,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresIn: tokens.expires_in,
        oauth,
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
    const oauth = googleOAuthConfig();
    if (!oauth) {
      throw new ServiceUnavailableException(GOOGLE_MESSAGES.signInNotConfigured);
    }
    const tokens = await this.client.requestTokens({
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
    const oauth = googleOAuthConfig();
    if (!oauth || !tokens.grantedScope.split(' ').includes(CALENDAR_SCOPE)) {
      return false;
    }
    try {
      await this.assertOwner(familyId, userId);
    } catch {
      return false;
    }

    if (!tokens.refreshToken && !(await this.connections.hasStoredRefreshToken(familyId))) {
      return false;
    }

    await this.connections.saveConnection({
      familyId,
      userId,
      accountEmail,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      oauth,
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
    const oauth = googleOAuthConfig();
    if (!oauth) {
      throw new ServiceUnavailableException(GOOGLE_MESSAGES.notConfigured);
    }
    await this.assertOwner(familyId, userId);

    return this.locks.run(familyId, async () => {
      const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { familyId } });
      if (!connection) {
        throw new BadRequestException(GOOGLE_MESSAGES.notConnected);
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
    if (!googleOAuthConfig()) return { synced: 0, failed: 0 };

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
        await this.locks.run(connection.familyId, async () => {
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
    return this.syncEngine.pushLocalEvent(familyId, eventId);
  }

  /** Deletes a local event's Google mirror before the local row goes away. Never throws. */
  async removeLocalEvent(familyId: string, eventId: string): Promise<void> {
    return this.syncEngine.removeLocalEvent(familyId, eventId);
  }

  /** The two-way sync itself, in `google-calendar.sync.ts`. */
  private async doSync(
    familyId: string,
    connection: GoogleCalendarConnection
  ): Promise<GoogleCalendarSyncResult> {
    return this.syncEngine.sync(familyId, connection);
  }

  private async assertOwner(familyId: string, userId: string): Promise<void> {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId },
      select: { role: true },
    });
    if (!membership || membership.role !== 'OWNER') {
      throw new ForbiddenException(GOOGLE_MESSAGES.ownerOnly);
    }
  }
}
