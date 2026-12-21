import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { MailService } from '../../mail/mail.service';
import { hashToken } from '../auth/session.store';
import { FamilyInvitations } from './family-invitations';

interface FakeInvitation {
  id: string;
  familyId: string;
  email: string | null;
  channel: string;
  role: string;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  createdByUserId: string | null;
  createdAt: Date;
}

const matches = (invitation: FakeInvitation, where: Record<string, unknown>): boolean =>
  Object.entries(where).every(([key, value]) => {
    const actual = invitation[key as keyof FakeInvitation];
    if (value && typeof value === 'object' && 'gt' in value) {
      return actual instanceof Date && actual > (value as { gt: Date }).gt;
    }
    return actual === value;
  });

const build = (owner = true) => {
  const invitations: FakeInvitation[] = [];
  const memberships: Array<{ familyId: string; userId: string; role: string }> = [];
  let sequence = 0;
  const prisma = {
    familyInvitation: {
      findMany: vi.fn(async () => invitations),
      findFirst: vi.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          invitations.find((entry) => matches(entry, where)) ?? null
      ),
      create: vi.fn(async ({ data }: { data: Omit<FakeInvitation, 'id' | 'acceptedAt' | 'revokedAt' | 'createdAt'> }) => {
        const invitation: FakeInvitation = {
          ...data,
          id: `inv${++sequence}`,
          acceptedAt: null,
          revokedAt: null,
          createdAt: new Date(),
        };
        invitations.push(invitation);
        return invitation;
      }),
      updateMany: vi.fn(
        async ({ where, data }: { where: Record<string, unknown>; data: Partial<FakeInvitation> }) => {
          let count = 0;
          for (const entry of invitations) {
            if (matches(entry, where)) {
              Object.assign(entry, data);
              count += 1;
            }
          }
          return { count };
        }
      ),
    },
    familyMembership: {
      findFirst: vi.fn(
        async ({ where }: { where: { familyId: string; userId: string } }) =>
          memberships.find(
            (entry) => entry.familyId === where.familyId && entry.userId === where.userId
          ) ?? null
      ),
      create: vi.fn(async ({ data }: { data: (typeof memberships)[number] }) => {
        memberships.push(data);
        return data;
      }),
    },
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string } }) =>
        where.id ? { id: where.id, email: 'partner@anywhere.example', displayName: 'Partner' } : null
      ),
    },
    family: { findUnique: vi.fn(async () => ({ name: 'המשפחה' })) },
  };
  const service = new FamilyInvitations(
    prisma as unknown as PrismaService,
    { send: vi.fn(async () => true) } as unknown as MailService,
    new Logger('test'),
    async () => {
      if (!owner) throw new ForbiddenException('owner only');
    }
  );
  return { service, invitations, memberships };
};

const tokenOf = (inviteUrl: string) => inviteUrl.split('/invite/')[1];

describe('QR invitations', () => {
  it('creates a 15-minute MEMBER code with no email', async () => {
    const { service, invitations } = build();
    const before = Date.now();
    const { data } = await service.createQrInvitation('fam1', 'owner1');
    expect(data.email).toBeNull();
    expect(data.channel).toBe('QR');
    expect(data.role).toBe('MEMBER');
    expect(invitations[0].tokenHash).toBe(hashToken(tokenOf(data.inviteUrl)));
    const ttl = new Date(data.expiresAt).getTime() - before;
    expect(ttl).toBeGreaterThan(14 * 60 * 1000);
    expect(ttl).toBeLessThanOrEqual(15 * 60 * 1000 + 1000);
  });

  it('a new code revokes the previous one', async () => {
    const { service } = build();
    const first = await service.createQrInvitation('fam1', 'owner1');
    await service.createQrInvitation('fam1', 'owner1');
    await expect(
      service.acceptInvitation('partner1', tokenOf(first.data.inviteUrl))
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('joins with any email address, exactly once', async () => {
    const { service, memberships } = build();
    const { data } = await service.createQrInvitation('fam1', 'owner1');
    const token = tokenOf(data.inviteUrl);
    await expect(service.acceptInvitation('partner1', token)).resolves.toMatchObject({
      success: true,
      familyId: 'fam1',
    });
    expect(memberships).toEqual([{ familyId: 'fam1', userId: 'partner1', role: 'MEMBER' }]);
    await expect(service.acceptInvitation('partner2', token)).rejects.toBeInstanceOf(
      NotFoundException
    );
  });

  it('rejects an expired code', async () => {
    const { service, invitations } = build();
    const { data } = await service.createQrInvitation('fam1', 'owner1');
    invitations[0].expiresAt = new Date(Date.now() - 1000);
    await expect(
      service.acceptInvitation('partner1', tokenOf(data.inviteUrl))
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('only the owner can create a code', async () => {
    const { service } = build(false);
    await expect(service.createQrInvitation('fam1', 'member1')).rejects.toBeInstanceOf(
      ForbiddenException
    );
  });

  it('email invitations still reject a different address', async () => {
    const { service } = build();
    const { data } = await service.createInvitation('fam1', 'owner1', {
      email: 'invited@example.com',
    });
    await expect(
      service.acceptInvitation('partner1', tokenOf(data.inviteUrl))
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
