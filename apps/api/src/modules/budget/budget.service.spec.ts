import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { BudgetService } from './budget.service';

/** Owners are dad; mom and the kids are members. */
const MEMBERSHIPS = [
  { userId: 'dad', role: 'OWNER' },
  { userId: 'mom', role: 'MEMBER' },
];

const buildService = () => {
  const notifications = { create: vi.fn(async () => undefined) };
  const realtime = { emitExpenseCreated: vi.fn() };

  const prisma = {
    expense: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'exp1',
        ...data,
      })),
    },
    user: {
      findUnique: vi.fn(async () => ({ displayName: 'אמא' })),
    },
    familyMembership: {
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: { role?: string; userId: { not: string } };
        }) =>
          MEMBERSHIPS.filter(
            (membership) =>
              (!where.role || membership.role === where.role) &&
              membership.userId !== where.userId.not,
          ).map(({ userId }) => ({ userId })),
      ),
      findFirst: vi.fn(async () => ({ id: 'm1' })),
    },
  };

  const service = new BudgetService(
    prisma as unknown as PrismaService,
    realtime as unknown as RealtimeGateway,
    notifications as unknown as NotificationsService,
  );
  return { service, notifications, prisma };
};

const expense = {
  amount: 120,
  currency: 'ILS',
  category: 'סופר',
  description: 'קניות לשבת',
  occurredAt: '2026-12-19T18:00:00.000Z',
} as never;

describe('BudgetService expense notifications', () => {
  it('notifies the family owner when a member adds an expense', async () => {
    const { service, notifications } = buildService();

    await service.createExpense('fam1', 'mom', expense);

    expect(notifications.create).toHaveBeenCalledTimes(1);
    expect(notifications.create).toHaveBeenCalledWith('fam1', 'dad', {
      type: 'EXPENSE_ADDED',
      title: 'הוצאה חדשה',
      message: 'אמא: קניות לשבת · 120 ₪',
      relatedEntityType: 'Expense',
      relatedEntityId: 'exp1',
    });
  });

  it('does not notify the owner about their own expense', async () => {
    const { service, notifications } = buildService();

    await service.createExpense('fam1', 'dad', expense);

    expect(notifications.create).not.toHaveBeenCalled();
  });
});

describe('BudgetService expense attribution', () => {
  it('defaults a new expense to whoever writes it', async () => {
    const { service, prisma } = buildService();
    await service.createExpense('fam1', 'mom', expense);
    expect(prisma.expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ spentByUserId: 'mom', createdByUserId: 'mom' }),
      }),
    );
  });

  it('keeps an explicitly chosen member, and explicit null as unassigned', async () => {
    const { service, prisma } = buildService();
    await service.createExpense('fam1', 'mom', { ...(expense as object), spentByUserId: 'dad' } as never);
    expect(prisma.expense.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ spentByUserId: 'dad' }) }),
    );
    await service.createExpense('fam1', 'mom', { ...(expense as object), spentByUserId: null } as never);
    expect(prisma.expense.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ spentByUserId: null }) }),
    );
  });
});
