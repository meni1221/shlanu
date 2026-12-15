import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { PushService } from '../push/push.service';
import { PageQueryDto, resolvePage, toPage } from '../../pagination/pagination';

export interface CreateNotificationInput {
  type: string;
  title: string;
  message: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly push: PushService,
  ) {}

  async getNotifications(familyId: string, userId: string, query: PageQueryDto = {}) {
    const { limit, offset } = resolvePage(query);

    const notifications = await this.prisma.notification.findMany({
      where: { familyId, recipientUserId: userId },
      orderBy: { createdAt: 'desc' },
      skip: offset,
      take: limit + 1,
    });

    return toPage(notifications, limit);
  }

  async getUnreadCount(familyId: string, userId: string) {
    const count = await this.prisma.notification.count({
      where: { familyId, recipientUserId: userId, readAt: null },
    });

    return { count };
  }

  /**
   * Creates a notification for one family member, pushes it to the family room
   * immediately (so an open client updates without a refetch) and, when the
   * person enabled that kind of update, to their phone as well.
   *
   * `sendToUser` never rejects: a push that fails must not undo the task or
   * expense that caused it.
   */
  async create(familyId: string, recipientUserId: string, input: CreateNotificationInput) {
    const notification = await this.prisma.notification.create({
      data: {
        familyId,
        recipientUserId,
        type: input.type,
        title: input.title,
        message: input.message,
        relatedEntityType: input.relatedEntityType ?? null,
        relatedEntityId: input.relatedEntityId ?? null,
        readAt: null,
      },
    });

    this.realtime.emitNotificationCreated(familyId, notification);

    void this.push.sendToUser(
      recipientUserId,
      {
        title: input.title,
        body: input.message,
        url: '/app/notifications',
        tag: input.type,
      },
      input.type
    );

    return { data: notification };
  }

  async markAsRead(familyId: string, userId: string, notificationId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { id: notificationId, familyId, recipientUserId: userId },
      data: { readAt: new Date() },
    });

    if (count === 0) {
      throw new NotFoundException('התראה לא נמצאה');
    }

    const notification = await this.prisma.notification.findUniqueOrThrow({
      where: { id: notificationId },
    });

    this.realtime.emitNotificationRead(familyId, { id: notificationId });

    return { data: notification };
  }

  async markAllAsRead(familyId: string, userId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { familyId, recipientUserId: userId, readAt: null },
      data: { readAt: new Date() },
    });

    this.realtime.emitNotificationRead(familyId, { all: true });

    return { success: true, updated: count };
  }
}
