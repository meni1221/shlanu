import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { TasksService } from './tasks.service';

const MEMBERS = ['owner', 'guest'];

/** A tiny in-memory stand-in for the tables task assignment touches. */
const buildService = () => {
  const created: Array<Record<string, unknown>> = [];
  const updates: Array<Record<string, unknown>> = [];
  const notifications = { create: vi.fn(async () => undefined) };
  const realtime = {
    emitTaskCreated: vi.fn(),
    emitTaskUpdated: vi.fn(),
    emitTaskDeleted: vi.fn(),
  };

  const prisma = {
    familyMembership: {
      findFirst: vi.fn(
        async ({ where }: { where: { familyId: string; userId: string } }) =>
          where.familyId === 'fam1' && MEMBERS.includes(where.userId) ? { id: 'm1' } : null
      ),
    },
    task: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        created.push(data);
        return { id: 'task1', ...data };
      }),
      updateMany: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        updates.push(data);
        return { count: 1 };
      }),
      findUniqueOrThrow: vi.fn(async () => ({
        id: 'task1',
        title: 'מטלה',
        assigneeUserId: updates.at(-1)?.assigneeUserId ?? null,
      })),
    },
  };

  const service = new TasksService(
    prisma as unknown as PrismaService,
    realtime as unknown as RealtimeGateway,
    notifications as unknown as NotificationsService
  );
  return { service, created, updates, notifications };
};

describe('TasksService assignee membership', () => {
  it('refuses creating a task assigned to a non-member', async () => {
    const { service, created, notifications } = buildService();

    await expect(
      service.createTask('fam1', 'owner', { title: 'מטלה', assigneeUserId: 'outsider' })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(created).toHaveLength(0);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('creates a task assigned to a member and notifies them', async () => {
    const { service, created, notifications } = buildService();

    const result = await service.createTask('fam1', 'owner', {
      title: 'מטלה',
      assigneeUserId: 'guest',
    });

    expect(result.data.assigneeUserId).toBe('guest');
    expect(created).toHaveLength(1);
    expect(notifications.create).toHaveBeenCalledOnce();
  });

  it('creates an unassigned task without a membership check', async () => {
    const { service, created, notifications } = buildService();

    const result = await service.createTask('fam1', 'owner', { title: 'מטלה' });

    expect(result.data.assigneeUserId).toBeNull();
    expect(created).toHaveLength(1);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('refuses reassigning a task to a non-member', async () => {
    const { service, updates, notifications } = buildService();

    await expect(
      service.updateTask('fam1', 'task1', { assigneeUserId: 'outsider' })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updates).toHaveLength(0);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('reassigns a task to a member and notifies them', async () => {
    const { service, updates, notifications } = buildService();

    const result = await service.updateTask('fam1', 'task1', { assigneeUserId: 'guest' });

    expect(result.data.assigneeUserId).toBe('guest');
    expect(updates).toEqual([{ assigneeUserId: 'guest' }]);
    expect(notifications.create).toHaveBeenCalledOnce();
  });

  it('clears the assignee without a membership check', async () => {
    const { service, updates, notifications } = buildService();

    const result = await service.updateTask('fam1', 'task1', { assigneeUserId: '' });

    expect(result.data.assigneeUserId).toBeNull();
    expect(updates).toEqual([{ assigneeUserId: null }]);
    expect(notifications.create).not.toHaveBeenCalled();
  });
});
