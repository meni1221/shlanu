import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { MailService } from '../../mail/mail.service';
import { FamiliesService } from './families.service';

interface FakeMembership {
  familyId: string;
  userId: string;
  role: string;
  joinedAt: Date;
  user: { displayName: string; email: string };
}

const member = (userId: string, role: string): FakeMembership => ({
  familyId: 'fam1',
  userId,
  role,
  joinedAt: new Date('2026-01-01T00:00:00Z'),
  user: { displayName: userId, email: `${userId}@example.com` },
});

/** A tiny in-memory stand-in for the membership table the role change touches. */
const buildService = (memberships: FakeMembership[]) => {
  const prisma = {
    familyMembership: {
      findFirst: vi.fn(
        async ({ where }: { where: { familyId: string; userId: string } }) =>
          memberships.find(
            (entry) => entry.familyId === where.familyId && entry.userId === where.userId
          ) ?? null
      ),
      count: vi.fn(
        async ({ where }: { where: { familyId: string; role: string } }) =>
          memberships.filter(
            (entry) => entry.familyId === where.familyId && entry.role === where.role
          ).length
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { familyId_userId: { familyId: string; userId: string } };
          data: { role: string };
        }) => {
          const entry = memberships.find(
            (candidate) =>
              candidate.familyId === where.familyId_userId.familyId &&
              candidate.userId === where.familyId_userId.userId
          );
          if (entry) entry.role = data.role;
          return entry;
        }
      ),
      delete: vi.fn(
        async ({
          where,
        }: {
          where: { familyId_userId: { familyId: string; userId: string } };
        }) => {
          const index = memberships.findIndex(
            (candidate) =>
              candidate.familyId === where.familyId_userId.familyId &&
              candidate.userId === where.familyId_userId.userId
          );
          if (index >= 0) memberships.splice(index, 1);
          return { count: index >= 0 ? 1 : 0 };
        }
      ),
    },
    session: {
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    apiToken: { updateMany: vi.fn(async () => ({ count: 0 })) },
    oAuthRefreshToken: { updateMany: vi.fn(async () => ({ count: 0 })) },
    $transaction: vi.fn(async (operations: Array<Promise<unknown>>) =>
      Promise.all(operations)
    ),
  };

  const realtime = { evictUserFromFamily: vi.fn(async () => undefined) };
  const service = new FamiliesService(
    prisma as unknown as PrismaService,
    {} as MailService,
    realtime as never
  );
  return { service, memberships, prisma, realtime };
};

describe('FamiliesService.updateMemberRole', () => {
  it('lets the owner promote a member and demote them back', async () => {
    const { service, memberships } = buildService([member('owner', 'OWNER'), member('guest', 'MEMBER')]);

    const promoted = await service.updateMemberRole('fam1', 'owner', 'guest', { role: 'OWNER' });
    expect(promoted.data).toMatchObject({ id: 'guest', role: 'OWNER', isYou: false });
    expect(memberships.find((entry) => entry.userId === 'guest')?.role).toBe('OWNER');

    const demoted = await service.updateMemberRole('fam1', 'owner', 'guest', { role: 'MEMBER' });
    expect(demoted.data.role).toBe('MEMBER');
    expect(memberships.find((entry) => entry.userId === 'guest')?.role).toBe('MEMBER');
  });

  it('refuses a regular member changing roles', async () => {
    const { service } = buildService([member('owner', 'OWNER'), member('guest', 'MEMBER')]);

    await expect(
      service.updateMemberRole('fam1', 'guest', 'guest', { role: 'OWNER' })
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses demoting the last owner, including themselves', async () => {
    const { service, memberships } = buildService([member('owner', 'OWNER'), member('guest', 'MEMBER')]);

    await expect(
      service.updateMemberRole('fam1', 'owner', 'owner', { role: 'MEMBER' })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(memberships.find((entry) => entry.userId === 'owner')?.role).toBe('OWNER');
  });

  it('lets an owner step down when another owner remains', async () => {
    const { service, memberships } = buildService([member('owner', 'OWNER'), member('second', 'OWNER')]);

    const result = await service.updateMemberRole('fam1', 'owner', 'owner', { role: 'MEMBER' });
    expect(result.data).toMatchObject({ role: 'MEMBER', isYou: true });
    expect(memberships.find((entry) => entry.userId === 'owner')?.role).toBe('MEMBER');
  });

  it('refuses a target who is not in the family', async () => {
    const { service } = buildService([member('owner', 'OWNER')]);

    await expect(
      service.updateMemberRole('fam1', 'owner', 'stranger', { role: 'MEMBER' })
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('treats setting the role a member already has as a no-op', async () => {
    const { service, memberships } = buildService([member('owner', 'OWNER')]);

    const result = await service.updateMemberRole('fam1', 'owner', 'owner', { role: 'OWNER' });
    expect(result.data.role).toBe('OWNER');
    expect(memberships[0].role).toBe('OWNER');
  });
});

describe('FamiliesService.removeMember', () => {
  it('lets the owner remove a member and detaches their sessions', async () => {
    const { service, memberships, prisma } = buildService([
      member('owner', 'OWNER'),
      member('guest', 'MEMBER'),
    ]);

    const result = await service.removeMember('fam1', 'owner', 'guest');
    expect(result).toEqual({ success: true });
    expect(memberships.map((entry) => entry.userId)).toEqual(['owner']);
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { userId: 'guest', familyId: 'fam1' },
      data: { familyId: null },
    });
  });

  it('evicts the removed member from the realtime family room', async () => {
    const { service, realtime } = buildService([
      member('owner', 'OWNER'),
      member('guest', 'MEMBER'),
    ]);

    await service.removeMember('fam1', 'owner', 'guest');

    expect(realtime.evictUserFromFamily).toHaveBeenCalledWith('guest', 'fam1');
  });

  it('refuses a regular member removing someone else', async () => {
    const { service, memberships } = buildService([
      member('owner', 'OWNER'),
      member('guest', 'MEMBER'),
      member('third', 'MEMBER'),
    ]);

    await expect(service.removeMember('fam1', 'guest', 'third')).rejects.toBeInstanceOf(
      ForbiddenException
    );
    expect(memberships).toHaveLength(3);
  });

  it('refuses removing the last owner', async () => {
    const { service, memberships } = buildService([
      member('owner', 'OWNER'),
      member('guest', 'MEMBER'),
    ]);

    await expect(service.removeMember('fam1', 'owner', 'owner')).rejects.toBeInstanceOf(
      ConflictException
    );
    expect(memberships).toHaveLength(2);
  });

  it('lets an owner remove another owner when one remains', async () => {
    const { service, memberships } = buildService([
      member('owner', 'OWNER'),
      member('second', 'OWNER'),
    ]);

    await service.removeMember('fam1', 'owner', 'second');
    expect(memberships.map((entry) => entry.userId)).toEqual(['owner']);
  });

  it('refuses a target who is not in the family', async () => {
    const { service } = buildService([member('owner', 'OWNER')]);

    await expect(service.removeMember('fam1', 'owner', 'stranger')).rejects.toBeInstanceOf(
      NotFoundException
    );
  });
});

describe('FamiliesService.leaveFamily', () => {
  it('lets a member leave and detaches their sessions', async () => {
    const { service, memberships, prisma } = buildService([
      member('owner', 'OWNER'),
      member('guest', 'MEMBER'),
    ]);

    const result = await service.leaveFamily('fam1', 'guest');
    expect(result).toEqual({ success: true });
    expect(memberships.map((entry) => entry.userId)).toEqual(['owner']);
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { userId: 'guest', familyId: 'fam1' },
      data: { familyId: null },
    });
  });

  it('evicts a member who leaves from the realtime family room', async () => {
    const { service, realtime } = buildService([
      member('owner', 'OWNER'),
      member('guest', 'MEMBER'),
    ]);

    await service.leaveFamily('fam1', 'guest');

    expect(realtime.evictUserFromFamily).toHaveBeenCalledWith('guest', 'fam1');
  });

  it('refuses the last owner leaving', async () => {
    const { service, memberships } = buildService([
      member('owner', 'OWNER'),
      member('guest', 'MEMBER'),
    ]);

    await expect(service.leaveFamily('fam1', 'owner')).rejects.toBeInstanceOf(
      ConflictException
    );
    expect(memberships).toHaveLength(2);
  });

  it('lets an owner leave when another owner remains', async () => {
    const { service, memberships } = buildService([
      member('owner', 'OWNER'),
      member('second', 'OWNER'),
    ]);

    await service.leaveFamily('fam1', 'owner');
    expect(memberships.map((entry) => entry.userId)).toEqual(['second']);
  });

  it('refuses leaving a family the user does not belong to', async () => {
    const { service } = buildService([member('owner', 'OWNER')]);

    await expect(service.leaveFamily('fam1', 'stranger')).rejects.toBeInstanceOf(
      NotFoundException
    );
  });
});
