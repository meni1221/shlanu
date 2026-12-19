import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleCalendarService, PERIODIC_SYNC_BATCH } from './google-calendar.service';
import type { PrismaService } from '../../database/prisma.service';

const NOW = new Date('2026-12-19T20:00:00Z');
const STALE = new Date('2026-12-19T19:00:00Z');
const FRESH = new Date('2026-12-19T19:55:00Z');

interface ConnectionRow {
  familyId: string;
  lastSyncedAt: Date | null;
}

const makeService = (due: ConnectionRow[], latest: Record<string, ConnectionRow | null>) => {
  const findMany = vi.fn().mockResolvedValue(due);
  const findUnique = vi.fn(
    ({ where }: { where: { familyId: string } }) =>
      Promise.resolve(latest[where.familyId] ?? null)
  );
  const prisma = {
    googleCalendarConnection: { findMany, findUnique },
  } as unknown as PrismaService;
  const service = new GoogleCalendarService(prisma);
  // The full push/pull against Google is covered elsewhere; here only the
  // periodic selection, isolation and counting matter.
  const doSync = vi.fn().mockResolvedValue({
    pushed: 0,
    pulled: 0,
    updated: 0,
    deleted: 0,
    lastSyncedAt: NOW.toISOString(),
  });
  (service as unknown as { doSync: typeof doSync }).doSync = doSync;
  return { service, findMany, doSync };
};

describe('GoogleCalendarService.syncDueConnections', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.GOOGLE_CLIENT_ID = 'client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'client-secret';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('asks only for stale or never-synced connections, oldest first, capped', async () => {
    const { service, findMany } = makeService([], {});

    await expect(service.syncDueConnections(NOW)).resolves.toEqual({ synced: 0, failed: 0 });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { lastSyncedAt: null },
          { lastSyncedAt: { lt: new Date('2026-12-19T19:50:00Z') } },
        ],
      },
      orderBy: { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
      take: PERIODIC_SYNC_BATCH,
    });
  });

  it('syncs each due family and skips one a manual sync just refreshed', async () => {
    const due = [
      { familyId: 'family-1', lastSyncedAt: null },
      { familyId: 'family-2', lastSyncedAt: STALE },
    ];
    const { service, doSync } = makeService(due, {
      'family-1': { familyId: 'family-1', lastSyncedAt: null },
      'family-2': { familyId: 'family-2', lastSyncedAt: FRESH },
    });

    await expect(service.syncDueConnections(NOW)).resolves.toEqual({ synced: 1, failed: 0 });
    expect(doSync).toHaveBeenCalledTimes(1);
    expect(doSync).toHaveBeenCalledWith('family-1', expect.objectContaining({ familyId: 'family-1' }));
  });

  it('counts a failure without stopping the remaining families', async () => {
    const due = [
      { familyId: 'family-1', lastSyncedAt: STALE },
      { familyId: 'family-2', lastSyncedAt: STALE },
    ];
    const { service, doSync } = makeService(due, {
      'family-1': { familyId: 'family-1', lastSyncedAt: STALE },
      'family-2': { familyId: 'family-2', lastSyncedAt: STALE },
    });
    doSync.mockRejectedValueOnce(new Error('token revoked'));

    await expect(service.syncDueConnections(NOW)).resolves.toEqual({ synced: 1, failed: 1 });
    expect(doSync).toHaveBeenCalledTimes(2);
  });

  it('does nothing when Google Calendar is not configured on the server', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    const { service, findMany } = makeService([], {});

    await expect(service.syncDueConnections(NOW)).resolves.toEqual({ synced: 0, failed: 0 });
    expect(findMany).not.toHaveBeenCalled();
  });
});
