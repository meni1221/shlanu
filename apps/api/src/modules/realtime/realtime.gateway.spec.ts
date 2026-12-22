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

    expect(socket.join).not.toHaveBeenCalledWith('family:fam1');
    expect(socket.rooms.has('family:fam1')).toBe(false);
    expect(socket.rooms.has('user:user2')).toBe(true);
    expect(socket.data.familyId).toBeUndefined();
  });
});

describe('RealtimeGateway eviction', () => {
  const buildEvictableSocket = (
    userId: string,
    familyId: string | undefined,
    sessionTokenHash: string
  ) => {
    const rooms = new Set<string>(['socket-id', `user:${userId}`]);
    if (familyId) rooms.add(`family:${familyId}`);
    const socket = {
      id: `socket-${userId}-${sessionTokenHash}`,
      data: { userId, familyId, sessionTokenHash } as Record<string, unknown>,
      rooms,
      emit: vi.fn(),
      leave: vi.fn(async (room: string) => {
        rooms.delete(room);
      }),
      disconnect: vi.fn(),
    };
    return socket;
  };

  const attachServer = (
    gateway: RealtimeGateway,
    sockets: ReturnType<typeof buildEvictableSocket>[]
  ) => {
    gateway.server = {
      in: vi.fn((room: string) => ({
        fetchSockets: async () => sockets.filter((socket) => socket.rooms.has(room)),
      })),
    } as never;
  };

  it('evicts a removed member from the family room but leaves others alone', async () => {
    const gateway = buildGateway();
    const removed = buildEvictableSocket('user1', 'fam1', 'hash-a');
    const staying = buildEvictableSocket('user2', 'fam1', 'hash-b');
    const elsewhere = buildEvictableSocket('user1', 'fam2', 'hash-a');
    attachServer(gateway, [removed, staying, elsewhere]);

    await gateway.evictUserFromFamily('user1', 'fam1');

    expect(removed.rooms.has('family:fam1')).toBe(false);
    expect(removed.data.familyId).toBeUndefined();
    expect(removed.emit).toHaveBeenCalledWith('realtime:evicted', { familyId: 'fam1' });
    expect(removed.disconnect).not.toHaveBeenCalled();
    expect(staying.rooms.has('family:fam1')).toBe(true);
    expect(elsewhere.rooms.has('family:fam2')).toBe(true);
  });

  it('disconnects every socket of a user except the kept session', async () => {
    const gateway = buildGateway();
    const current = buildEvictableSocket('user1', 'fam1', 'hash-current');
    const otherDevice = buildEvictableSocket('user1', 'fam1', 'hash-other');
    const someoneElse = buildEvictableSocket('user2', 'fam1', 'hash-other');
    attachServer(gateway, [current, otherDevice, someoneElse]);

    await gateway.disconnectUserSockets('user1', 'hash-current');

    expect(current.disconnect).not.toHaveBeenCalled();
    expect(otherDevice.disconnect).toHaveBeenCalledWith(true);
    expect(someoneElse.disconnect).not.toHaveBeenCalled();
  });

  it('disconnects all sockets when no session is kept (reset / deletion)', async () => {
    const gateway = buildGateway();
    const first = buildEvictableSocket('user1', 'fam1', 'hash-a');
    const second = buildEvictableSocket('user1', 'fam1', 'hash-b');
    attachServer(gateway, [first, second]);

    await gateway.disconnectUserSockets('user1');

    expect(first.disconnect).toHaveBeenCalledWith(true);
    expect(second.disconnect).toHaveBeenCalledWith(true);
  });
});
