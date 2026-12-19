import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { BabyService } from './baby.service';

const buildService = (memberIds: string[]) => {
  const notifications = { create: vi.fn(async () => undefined) };
  const realtime = { emitBabyLogCreated: vi.fn() };

  const prisma = {
    babyProfile: {
      findFirst: vi.fn(async () => ({ id: 'baby1', displayName: 'נועה' })),
    },
    babyLog: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'log1',
        ...data,
      })),
    },
    user: {
      findUnique: vi.fn(async () => ({ displayName: 'אמא' })),
    },
    familyMembership: {
      findMany: vi.fn(
        async ({ where }: { where: { userId: { not: string } } }) =>
          memberIds
            .filter((userId) => userId !== where.userId.not)
            .map((userId) => ({ userId })),
      ),
    },
  };

  const service = new BabyService(
    prisma as unknown as PrismaService,
    realtime as unknown as RealtimeGateway,
    notifications as unknown as NotificationsService,
  );
  return { service, notifications };
};

describe('BabyService family notifications', () => {
  it('notifies every other member, naming who reported the activity', async () => {
    const { service, notifications } = buildService(['mom', 'dad', 'grandma']);

    await service.createLog('fam1', 'mom', {
      babyProfileId: 'baby1',
      type: 'FEEDING',
      occurredAt: '2026-12-19T18:00:00.000Z',
    } as never);

    expect(notifications.create).toHaveBeenCalledTimes(2);
    expect(notifications.create).toHaveBeenCalledWith('fam1', 'dad', {
      type: 'BABY_LOG',
      title: 'עדכון תינוק',
      message: 'אמא דיווח/ה: הזנה · נועה',
      relatedEntityType: 'BabyLog',
      relatedEntityId: 'log1',
    });
    expect(notifications.create).toHaveBeenCalledWith(
      'fam1',
      'grandma',
      expect.objectContaining({ type: 'BABY_LOG' }),
    );
    expect(notifications.create).not.toHaveBeenCalledWith(
      'fam1',
      'mom',
      expect.anything(),
    );
  });

  it('stays silent when the reporter is the only member', async () => {
    const { service, notifications } = buildService(['mom']);

    await service.createLog('fam1', 'mom', {
      babyProfileId: 'baby1',
      type: 'SLEEP',
      occurredAt: '2026-12-19T18:00:00.000Z',
    } as never);

    expect(notifications.create).not.toHaveBeenCalled();
  });
});
