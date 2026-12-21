import * as bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import { sessionStore } from '../auth/session.store';
import { SettingsService } from './settings.service';

/** `hashToken` is the identity here, so assertions read as the raw tokens. */
vi.mock('../auth/session.store', () => ({
  hashToken: (token: string) => token,
  sessionStore: {
    deleteForUserExcept: vi.fn(async () => undefined),
  },
}));

const buildService = async () => {
  const user = {
    id: 'user1',
    email: 'user@example.com',
    displayName: 'User',
    passwordHash: await bcrypt.hash('old-password-1', 4),
  };
  const prisma = {
    user: {
      findUnique: vi.fn(async () => user),
      update: vi.fn(async () => user),
    },
    apiToken: { updateMany: vi.fn(async () => ({ count: 0 })) },
    oAuthRefreshToken: { updateMany: vi.fn(async () => ({ count: 0 })) },
    $transaction: vi.fn(async (operations: Array<Promise<unknown>>) =>
      Promise.all(operations)
    ),
  };
  const realtime = { disconnectUserSockets: vi.fn(async () => undefined) };
  const service = new SettingsService(
    prisma as unknown as PrismaService,
    realtime as never
  );
  return { service, realtime };
};

describe('SettingsService.changePassword', () => {
  it('signs out every other session and socket, keeping the current one', async () => {
    const { service, realtime } = await buildService();

    await service.changePassword(
      'user1',
      { currentPassword: 'old-password-1', newPassword: 'new-password-1' },
      'current-session-token'
    );

    expect(sessionStore.deleteForUserExcept).toHaveBeenCalledWith(
      'user1',
      'current-session-token'
    );
    expect(realtime.disconnectUserSockets).toHaveBeenCalledWith(
      'user1',
      'current-session-token'
    );
  });

  it('signs out all sessions when the current one is unknown', async () => {
    const { service, realtime } = await buildService();

    await service.changePassword('user1', {
      currentPassword: 'old-password-1',
      newPassword: 'new-password-1',
    });

    expect(sessionStore.deleteForUserExcept).toHaveBeenCalledWith('user1', undefined);
    expect(realtime.disconnectUserSockets).toHaveBeenCalledWith('user1', undefined);
  });
});
