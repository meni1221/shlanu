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
    },
  };

  const service = new FamiliesService(
    prisma as unknown as PrismaService,
    {} as MailService
  );
  return { service, memberships };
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
