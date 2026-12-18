import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { TasksService } from './tasks.service';

const MEMBERS = ['owner', 'guest'];

/** A tiny in-memory stand-in for the tables task assignment touches. */
const buildService = (existingAssignee: string | null = null) => {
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
      findFirst: vi.fn(async () => ({ assigneeUserId: existingAssignee })),
      findMany: vi.fn(async () => [{ id: 'task1' }, { id: 'task2' }]),
      deleteMany: vi.fn(async () => ({ count: 2 })),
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
  return { service, created, updates, notifications, realtime, prisma };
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
      service.updateTask('fam1', 'owner', 'task1', { assigneeUserId: 'outsider' })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updates).toHaveLength(0);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('reassigns a task to a member and notifies them', async () => {
    const { service, updates, notifications } = buildService();

    const result = await service.updateTask('fam1', 'owner', 'task1', { assigneeUserId: 'guest' });

    expect(result.data.assigneeUserId).toBe('guest');
    expect(updates).toEqual([{ assigneeUserId: 'guest' }]);
    expect(notifications.create).toHaveBeenCalledOnce();
  });

  it('does not notify again when the assignee is unchanged', async () => {
    const { service, notifications } = buildService('guest');

    await service.updateTask('fam1', 'owner', 'task1', {
      title: 'שם חדש',
      assigneeUserId: 'guest',
    });

    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('does not notify when the editor assigns the task to themselves', async () => {
    const { service, notifications } = buildService('guest');

    await service.updateTask('fam1', 'owner', 'task1', { assigneeUserId: 'owner' });

    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('clears the assignee without a membership check', async () => {
    const { service, updates, notifications } = buildService();

    const result = await service.updateTask('fam1', 'owner', 'task1', { assigneeUserId: '' });

    expect(result.data.assigneeUserId).toBeNull();
    expect(updates).toEqual([{ assigneeUserId: null }]);
    expect(notifications.create).not.toHaveBeenCalled();
  });
});


describe('TasksService bulk delete', () => {
  it('deletes only within the family and emits per deleted task', async () => {
    const { service, realtime, prisma } = buildService();

    const result = await service.bulkDeleteTasks('fam1', { ids: ['task1', 'task2', 'task1'] });

    expect(result).toEqual({ success: true, deleted: 2 });
    expect(prisma.task.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['task1', 'task2'] }, familyId: 'fam1' },
    });
    expect(realtime.emitTaskDeleted).toHaveBeenCalledTimes(2);
    expect(realtime.emitTaskDeleted).toHaveBeenCalledWith('fam1', 'task1');
  });
});

describe('TasksService edit', () => {
  it('clears optional fields when they are sent as null', async () => {
    const { service, updates } = buildService();

    await service.updateTask('fam1', 'owner', 'task1', {
      title: 'שם חדש',
      description: null,
      category: null,
      dueAt: null,
      assigneeUserId: null,
    });

    expect(updates).toEqual([
      {
        title: 'שם חדש',
        description: null,
        category: null,
        dueAt: null,
        assigneeUserId: null,
      },
    ]);
  });
});
