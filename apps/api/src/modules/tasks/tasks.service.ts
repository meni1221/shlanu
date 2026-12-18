import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Task } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { BulkDeleteTasksDto, CreateTaskDto, ListTasksQueryDto, UpdateTaskDto } from './dto/index';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { resolvePage, toPage } from '../../pagination/pagination';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationsService,
  ) {}

  async getFamilyTasks(familyId: string, query: ListTasksQueryDto = {}) {
    const { limit, offset } = resolvePage(query);

    const where: Prisma.TaskWhereInput = { familyId };
    if (query.status === 'open') where.status = { not: 'COMPLETED' };
    if (query.status === 'completed') where.status = 'COMPLETED';

    const tasks = await this.prisma.task.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: offset,
      // One extra record tells the caller whether another page exists.
      take: limit + 1,
    });

    return toPage(tasks, limit);
  }

  async getTask(familyId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, familyId } });
    if (!task) {
      throw new NotFoundException('משימה לא נמצאה');
    }

    return { data: task };
  }

  async createTask(familyId: string, userId: string, data: CreateTaskDto) {
    const assigneeUserId = await this.resolveAssigneeId(familyId, data.assigneeUserId);
    const task = await this.prisma.task.create({
      data: {
        familyId,
        title: data.title,
        description: data.description ?? null,
        priority: data.priority ?? 'MEDIUM',
        category: data.category ?? null,
        dueAt: data.dueAt ? new Date(data.dueAt) : null,
        assigneeUserId,
        createdByUserId: userId,
        status: 'OPEN',
      },
    });

    await this.notifyAssignee(familyId, userId, task, 'TASK_ASSIGNED', 'שויכה לכם משימה חדשה');
    this.realtime.emitTaskCreated(familyId, task);

    return { data: task };
  }

  async updateTask(familyId: string, userId: string, taskId: string, data: UpdateTaskDto) {
    const update: Prisma.TaskUncheckedUpdateInput = {};

    if (data.title !== undefined) update.title = data.title;
    if (data.description !== undefined) update.description = data.description;
    if (data.priority !== undefined) update.priority = data.priority;
    if (data.category !== undefined) update.category = data.category;
    if (data.assigneeUserId !== undefined) {
      update.assigneeUserId = await this.resolveAssigneeId(familyId, data.assigneeUserId);
    }
    if (data.dueAt !== undefined) update.dueAt = data.dueAt ? new Date(data.dueAt) : null;

    if (data.status === 'COMPLETED') {
      update.status = 'COMPLETED';
      update.completedAt = new Date();
    } else if (data.status !== undefined) {
      update.status = data.status;
      update.completedAt = null;
    }

    // The previous assignee decides whether this edit is a new assignment
    // worth notifying about, or the same one saved again.
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, familyId },
      select: { assigneeUserId: true },
    });
    if (!existing) {
      throw new NotFoundException('משימה לא נמצאה');
    }

    await this.prisma.task.updateMany({
      where: { id: taskId, familyId },
      data: update,
    });

    const task = await this.prisma.task.findUniqueOrThrow({ where: { id: taskId } });

    // Notify only on an actual change of assignee; notifyAssignee also
    // stays silent when the editor assigned the task to themselves.
    if (task.assigneeUserId && task.assigneeUserId !== existing.assigneeUserId) {
      await this.notifyAssignee(familyId, userId, task, 'TASK_ASSIGNED', 'שויכה לכם משימה');
    }
    this.realtime.emitTaskUpdated(familyId, task);

    return { data: task };
  }

  /**
   * Deletes several of the family's tasks at once. Ids from another family
   * simply match nothing, exactly like a single delete of a missing task
   * would be scoped — the family filter is the boundary.
   */
  async bulkDeleteTasks(familyId: string, data: BulkDeleteTasksDto) {
    const ids = [...new Set(data.ids)];
    const existing = await this.prisma.task.findMany({
      where: { id: { in: ids }, familyId },
      select: { id: true },
    });

    const { count } = await this.prisma.task.deleteMany({
      where: { id: { in: ids }, familyId },
    });

    for (const task of existing) {
      this.realtime.emitTaskDeleted(familyId, task.id);
    }

    return { success: true, deleted: count };
  }

  async deleteTask(familyId: string, taskId: string) {
    const { count } = await this.prisma.task.deleteMany({ where: { id: taskId, familyId } });
    if (count === 0) {
      throw new NotFoundException('משימה לא נמצאה');
    }

    this.realtime.emitTaskDeleted(familyId, taskId);

    return { success: true };
  }

  /**
   * A task may be assigned to one member of this family, or to nobody.
   *
   * Without this check anyone who knows another user's id could assign them
   * tasks and spam them with notifications carrying the task title.
   */
  private async resolveAssigneeId(
    familyId: string,
    assigneeUserId?: string | null
  ): Promise<string | null> {
    if (assigneeUserId === undefined || assigneeUserId === null || assigneeUserId === '') {
      return null;
    }

    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId, userId: assigneeUserId },
      select: { id: true },
    });

    if (!membership) {
      throw new BadRequestException('בן/בת המשפחה שנבחרו אינם חברים במשפחה');
    }

    return assigneeUserId;
  }

  /** Notifies the assignee, unless they are the one who acted. */
  private async notifyAssignee(
    familyId: string,
    actingUserId: string,
    task: Task,
    type: string,
    title: string,
  ) {
    const assignee = task.assigneeUserId;
    if (!assignee || assignee === actingUserId) return;

    await this.notifications.create(familyId, assignee, {
      type,
      title,
      message: task.title,
      relatedEntityType: 'Task',
      relatedEntityId: task.id,
    });
  }
}
