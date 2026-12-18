import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { GoogleCalendarService, type GoogleSignupTokens } from './google-calendar.service';
import type { PrismaService } from '../../database/prisma.service';

const tokens = (overrides: Partial<GoogleSignupTokens> = {}): GoogleSignupTokens => ({
  accessToken: 'access-token',
  refreshToken: 'refresh-token',
  expiresIn: 3600,
  grantedScope: 'openid email https://www.googleapis.com/auth/calendar.events',
  ...overrides,
});

const makeService = (role: string | null = 'OWNER', existingRefresh: string | null = null) => {
  const upsert = vi.fn().mockResolvedValue({});
  const prisma = {
    familyMembership: {
      findFirst: vi.fn().mockResolvedValue(role ? { role } : null),
    },
    googleCalendarConnection: {
      findUnique: vi
        .fn()
        .mockResolvedValue(existingRefresh ? { refreshTokenEncrypted: existingRefresh } : null),
      upsert,
    },
  } as unknown as PrismaService;
  const service = new GoogleCalendarService(prisma);
  vi.spyOn(service, 'syncNow').mockResolvedValue({
    data: { pushed: 0, pulled: 0, updated: 0, deleted: 0, lastSyncedAt: new Date().toISOString() },
  });
  return { service, upsert };
};

describe('GoogleCalendarService.connectFromSignup', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.GOOGLE_CLIENT_ID = 'client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'client-secret';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('connects and starts a sync when the calendar scope was granted', async () => {
    const { service, upsert } = makeService();
    const connected = await service.connectFromSignup('family-1', 'user-1', 'a@b.com', tokens());
    expect(connected).toBe(true);
    expect(upsert).toHaveBeenCalledTimes(1);
    const call = upsert.mock.calls[0][0] as {
      create: { accessTokenEncrypted: string; refreshTokenEncrypted: string };
    };
    // Tokens are stored encrypted, never as the plain values Google sent.
    expect(call.create.accessTokenEncrypted).not.toContain('access-token');
    expect(call.create.refreshTokenEncrypted).not.toContain('refresh-token');
    expect(service.syncNow).toHaveBeenCalledWith('family-1', 'user-1');
  });

  it('skips the connection when the user declined the calendar scope', async () => {
    const { service, upsert } = makeService();
    const connected = await service.connectFromSignup(
      'family-1',
      'user-1',
      'a@b.com',
      tokens({ grantedScope: 'openid email' })
    );
    expect(connected).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('skips the connection for a non-owner', async () => {
    const { service, upsert } = makeService('MEMBER');
    const connected = await service.connectFromSignup('family-1', 'user-1', 'a@b.com', tokens());
    expect(connected).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('skips when Google sent no refresh token and none is stored', async () => {
    const { service, upsert } = makeService();
    const connected = await service.connectFromSignup(
      'family-1',
      'user-1',
      'a@b.com',
      tokens({ refreshToken: undefined })
    );
    expect(connected).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
  });
});
