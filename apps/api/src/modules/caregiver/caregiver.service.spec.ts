import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { BabyService } from '../baby/baby.service';
import { CaregiverService } from './caregiver.service';

const build = (overrides: Record<string, unknown> = {}) => {
  const baby = {
    getLogs: vi.fn(async () => ({ data: [], hasMore: false })),
    createLog: vi.fn(async () => ({ data: { id: 'log1' } })),
  };
  const prisma = {
    familyMembership: {
      findFirst: vi.fn(async () => ({ id: 'm1' })),
    },
    babyProfile: {
      findFirst: vi.fn(async () => ({ id: 'baby1', displayName: 'יוסי' })),
    },
    user: { findUnique: vi.fn(async () => null) },
    caregiverAccess: {
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
      upsert: vi.fn(async ({ create }: { create: Record<string, unknown> }) => ({
        id: 'access1',
        ...create,
      })),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    caregiverInvitation: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'inv1',
        ...data,
      })),
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
      update: vi.fn(async () => ({})),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    babyLog: { findFirst: vi.fn(async () => null) },
    ...overrides,
  };
  const service = new CaregiverService(
    prisma as unknown as PrismaService,
    baby as unknown as BabyService,
  );
  return { service, prisma, baby };
};

describe('CaregiverService', () => {
  it('invites a caregiver to one baby with a single-use link', async () => {
    const { service } = build();
    const result = await service.createInvitation('fam1', 'mom', {
      babyProfileId: 'baby1',
    } as never);
    expect(result.data.babyName).toBe('יוסי');
    expect(result.data.inviteUrl).toContain('/caregiver-invite/');
  });

  it('refuses invitation management from outside the family', async () => {
    const { service } = build({
      familyMembership: { findFirst: vi.fn(async () => null) },
    });
    await expect(
      service.createInvitation('fam1', 'stranger', { babyProfileId: 'baby1' } as never),
    ).rejects.toThrow('רק חברי המשפחה');
  });

  it('accepting grants access to that baby only and burns the invitation', async () => {
    const { service, prisma } = build({
      caregiverInvitation: {
        create: vi.fn(),
        findFirst: vi.fn(async () => ({
          id: 'inv1',
          familyId: 'fam1',
          babyProfileId: 'baby1',
          acceptedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        })),
        findMany: vi.fn(async () => []),
        update: vi.fn(async () => ({})),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    });
    const result = await service.acceptInvitation('caregiver1', 'raw-token');
    expect(result.data.babyProfileId).toBe('baby1');
    expect(prisma.caregiverInvitation.update).toHaveBeenCalled();
  });

  it('rejects an expired or used invitation', async () => {
    const { service } = build({
      caregiverInvitation: {
        create: vi.fn(),
        findFirst: vi.fn(async () => ({
          id: 'inv1',
          familyId: 'fam1',
          babyProfileId: 'baby1',
          acceptedAt: new Date(),
          expiresAt: new Date(Date.now() + 60_000),
        })),
        findMany: vi.fn(async () => []),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
    });
    await expect(service.acceptInvitation('caregiver1', 'raw')).rejects.toThrow(
      'כבר נוצלה',
    );
  });

  it('a caregiver cannot read or log a baby they were not invited to', async () => {
    const { service, baby } = build();
    await expect(service.getLogs('caregiver1', 'baby-other')).rejects.toThrow(
      'אין גישה',
    );
    await expect(
      service.createLog('caregiver1', 'baby-other', {
        type: 'FEEDING',
        occurredAt: '2027-01-01T08:00:00.000Z',
      } as never),
    ).rejects.toThrow('אין גישה');
    expect(baby.getLogs).not.toHaveBeenCalled();
    expect(baby.createLog).not.toHaveBeenCalled();
  });

  it('logging goes through the baby service in the baby family, naming the caregiver', async () => {
    const { service, baby } = build({
      caregiverAccess: {
        findFirst: vi.fn(async () => ({
          id: 'access1',
          familyId: 'fam1',
          babyProfileId: 'baby1',
        })),
        findMany: vi.fn(async () => []),
        upsert: vi.fn(),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    });
    await service.createLog('caregiver1', 'baby1', {
      type: 'FEEDING',
      occurredAt: '2027-01-01T08:00:00.000Z',
      babyProfileId: 'baby-other',
    } as never);
    expect(baby.createLog).toHaveBeenCalledWith(
      'fam1',
      'caregiver1',
      expect.objectContaining({ babyProfileId: 'baby1' }),
    );
  });

  it('revoking access closes the door immediately', async () => {
    const { service, prisma } = build();
    await service.revokeAccess('fam1', 'mom', 'access1');
    expect(prisma.caregiverAccess.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'access1', familyId: 'fam1', revokedAt: null },
      }),
    );
  });

  it('myBabies is empty for a regular user, so the switch stays hidden', async () => {
    const { service } = build();
    const result = await service.myBabies('regular-user');
    expect(result.data).toEqual([]);
  });
});
