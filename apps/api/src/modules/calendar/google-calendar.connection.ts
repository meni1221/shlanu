import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import type { GoogleCalendarConnection } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { googleOAuthConfig } from './google-calendar.config';
import {
  GOOGLE_DEFAULT_TOKEN_TTL_SECONDS,
  GOOGLE_MESSAGES,
  GOOGLE_PRIMARY_CALENDAR_ID,
  GOOGLE_TOKEN_REFRESH_MARGIN_MS,
} from './google-calendar.constants';
import { decryptToken, encryptToken } from './google-calendar.crypto';
import type { GoogleCalendarClient } from './google-calendar.client';
import type { GoogleOAuthConfig } from './google-calendar.types';

export interface SaveGoogleConnectionInput {
  familyId: string;
  userId: string;
  accountEmail: string | null;
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  oauth: GoogleOAuthConfig;
}

/**
 * Persistence and token upkeep for a family's Google connection: saving a
 * fresh grant (encrypted, full pull next time) and handing out a live
 * access token, refreshing it when it is about to expire.
 */
export class GoogleCalendarConnectionStore {
  constructor(
    private readonly prisma: PrismaService,
    private readonly client: GoogleCalendarClient
  ) {}

  /** Whether a stored refresh token exists to keep when Google sends none. */
  async hasStoredRefreshToken(familyId: string): Promise<boolean> {
    const existing = await this.prisma.googleCalendarConnection.findUnique({
      where: { familyId },
      select: { refreshTokenEncrypted: true },
    });
    return Boolean(existing?.refreshTokenEncrypted);
  }

  async saveConnection(input: SaveGoogleConnectionInput): Promise<void> {
    const { familyId, userId, accountEmail, oauth } = input;
    const tokenExpiresAt = new Date(
      Date.now() + (input.expiresIn ?? GOOGLE_DEFAULT_TOKEN_TTL_SECONDS) * 1000
    );
    const accessTokenEncrypted = encryptToken(input.accessToken, oauth.clientSecret);
    const refreshTokenEncrypted = input.refreshToken
      ? encryptToken(input.refreshToken, oauth.clientSecret)
      : undefined;

    await this.prisma.googleCalendarConnection.upsert({
      where: { familyId },
      create: {
        familyId,
        connectedByUserId: userId,
        accountEmail,
        calendarId: GOOGLE_PRIMARY_CALENDAR_ID,
        accessTokenEncrypted,
        refreshTokenEncrypted: refreshTokenEncrypted ?? null,
        tokenExpiresAt,
      },
      update: {
        connectedByUserId: userId,
        accountEmail,
        calendarId: GOOGLE_PRIMARY_CALENDAR_ID,
        accessTokenEncrypted,
        ...(refreshTokenEncrypted ? { refreshTokenEncrypted } : {}),
        tokenExpiresAt,
        // A fresh OAuth grant redoes the full pull once.
        syncToken: null,
      },
    });
  }

  async accessTokenFor(connection: GoogleCalendarConnection): Promise<string> {
    const oauth = googleOAuthConfig();
    if (!oauth) throw new ServiceUnavailableException(GOOGLE_MESSAGES.notConfigured);

    if (connection.tokenExpiresAt.getTime() > Date.now() + GOOGLE_TOKEN_REFRESH_MARGIN_MS) {
      try {
        return decryptToken(connection.accessTokenEncrypted, oauth.clientSecret);
      } catch {
        throw new ConflictException(GOOGLE_MESSAGES.connectionExpired);
      }
    }

    if (!connection.refreshTokenEncrypted) {
      throw new ConflictException(GOOGLE_MESSAGES.connectionExpired);
    }

    let refreshToken: string;
    try {
      refreshToken = decryptToken(connection.refreshTokenEncrypted, oauth.clientSecret);
    } catch {
      throw new ConflictException(GOOGLE_MESSAGES.connectionExpired);
    }

    const tokens = await this.client.requestTokens({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
    });

    const tokenExpiresAt = new Date(
      Date.now() + (tokens.expires_in ?? GOOGLE_DEFAULT_TOKEN_TTL_SECONDS) * 1000
    );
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
}
