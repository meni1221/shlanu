import { describe, expect, it, vi } from 'vitest';
import type { Socket } from 'socket.io';
import type { PrismaService } from '../../database/prisma.service';
import { RealtimeGateway } from './realtime.gateway';

/**
 * Sessions keyed by the raw token the fake socket presents. `hashToken` is
 * the identity here, so the map below is what `sessionStore.get` sees.
 */
const sessions: Record<string, { userId: string; familyId?: string; expiresAt: number }> = {
  'member-token': { userId: 'user1', expiresAt: Date.now() + 60_000 },
  'outsider-token': { userId: 'user2', expiresAt: Date.now() + 60_000 },
  'stale-session-token': {
    userId: 'user2',
    familyId: 'fam1',
    expiresAt: Date.now() + 60_000,
  },
};

vi.mock('../auth/session.store', () => ({
  hashToken: (token: string) => token,
  sessionStore: {
    get: async (tokenHash: string) => sessions[tokenHash],
  },
}));

/** Only user1 belongs to fam1. */
const buildGateway = () => {
  const prisma = {
    familyMembership: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { familyId_userId: { familyId: string; userId: string } };
        }) =>
          where.familyId_userId.familyId === 'fam1' &&
          where.familyId_userId.userId === 'user1'
            ? { id: 'membership1' }
            : null
      ),
    },
  };
  return new RealtimeGateway(prisma as unknown as PrismaService);
};

const buildSocket = (token: string) => {
  const rooms = new Set<string>(['socket-id']);
  const socket = {
    id: 'socket-id',
    handshake: { auth: { token }, headers: {} },
    data: {} as Record<string, unknown>,
    rooms,
    join: vi.fn((room: string) => rooms.add(room)),
    leave: vi.fn((room: string) => rooms.delete(room)),
    emit: vi.fn(),
    disconnect: vi.fn(),
  };
  return socket as unknown as Socket & typeof socket;
};

describe('RealtimeGateway membership check', () => {
  it('rejects a subscribe to a family the user does not belong to', async () => {
    const gateway = buildGateway();
    const socket = buildSocket('outsider-token');

    const result = await gateway.handleSubscribe(socket, { familyId: 'fam1' });

    expect(result).toEqual({ ok: false });
    expect(socket.join).not.toHaveBeenCalled();
    expect(socket.rooms.has('family:fam1')).toBe(false);
  });

  it('lets a member subscribe when the session has no family yet', async () => {
    const gateway = buildGateway();
    const socket = buildSocket('member-token');

    const result = await gateway.handleSubscribe(socket, { familyId: 'fam1' });

    expect(result).toEqual({ ok: true, familyId: 'fam1' });
    expect(socket.rooms.has('family:fam1')).toBe(true);
  });

  it('does not join the session family room when membership is gone', async () => {
    const gateway = buildGateway();
    const socket = buildSocket('stale-session-token');

    await gateway.handleConnection(socket);

    expect(socket.join).not.toHaveBeenCalled();
    expect(socket.data.familyId).toBeUndefined();
  });
});
