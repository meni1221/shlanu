import { Injectable, Logger } from '@nestjs/common';
import type { PushSubscription } from '@prisma/client';
import * as webpush from 'web-push';
import { PrismaService } from '../../database/prisma.service';
import { withNotificationDefaults } from '../../database/notification-prefs';
import type { SubscribeDto } from './dto';
import { isPushEnabledFor } from './push-preference';

/** What a notification looks like once it reaches the phone. */
export interface PushMessage {
  title: string;
  body: string;
  /** Where a tap should land, relative to the site root. */
  url?: string;
  /** Notifications with the same tag replace each other instead of stacking. */
  tag?: string;
}

/**
 * Web Push delivery.
 *
 * The API signs each message with the project's VAPID key pair and hands it to
 * the browser's push service, which keeps it until the device is reachable —
 * the app does not have to be open for a notification to arrive. Without the
 * keys the feature is off: `getConfig()` says so and the settings screen hides
 * the switch instead of pretending.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly enabled: boolean;
  private readonly publicKey: string | null;

  constructor(private readonly prisma: PrismaService) {
    const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null;
    const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || null;

    this.publicKey = publicKey;
    this.enabled = Boolean(publicKey && privateKey);

    if (publicKey && privateKey) {
      // `mailto:` is the contact the push services show if delivery ever goes
      // wrong; it is required by the protocol.
      const subject = process.env.VAPID_SUBJECT ?? 'mailto:no-reply@shlanu.app';
      webpush.setVapidDetails(subject, publicKey, privateKey);
    }
  }

  getConfig() {
    return { enabled: this.enabled, publicKey: this.publicKey };
  }

  /**
   * Stores a device. The endpoint is unique, so signing in on a device that was
   * already subscribed — or by a different account — updates the row instead of
   * creating a second copy that would receive the same message twice.
   */
  async subscribe(userId: string, dto: SubscribeDto, userAgent?: string) {
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      create: {
        userId,
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: userAgent?.slice(0, 255) ?? null,
      },
      update: {
        userId,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: userAgent?.slice(0, 255) ?? null,
      },
    });

    return { success: true as const };
  }

  async unsubscribe(userId: string, endpoint: string) {
    const { count } = await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });

    return { success: true as const, removed: count };
  }

  /**
   * Sends one notification to every device the person registered.
   *
   * Never throws: a push that fails must not fail the task or expense that
   * triggered it. A subscription the push service calls gone (404/410) is
   * removed — that is how uninstalled apps clean themselves up.
   */
  async sendToUser(userId: string, message: PushMessage, notificationType?: string) {
    if (!this.enabled) return;

    // Read the switches through the defaults, so a row written before one of
    // them existed still answers in full.
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPreferences: true },
    });
    if (!user) return;

    if (!isPushEnabledFor(notificationType, withNotificationDefaults(user.notificationPreferences))) {
      return;
    }

    const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId } });
    if (subscriptions.length === 0) return;

    const results = await Promise.allSettled(
      subscriptions.map((subscription) => this.deliver(subscription, message))
    );

    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed > 0) {
      this.logger.warn(`Push delivery failed for ${failed}/${subscriptions.length} devices`);
    }
  }

  private async deliver(subscription: PushSubscription, message: PushMessage) {
    const payload = JSON.stringify({
      title: message.title,
      body: message.body,
      url: message.url ?? '/app/notifications',
      tag: message.tag,
    });

    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        payload,
        { TTL: 60 * 60 }
      );

      await this.prisma.pushSubscription.update({
        where: { id: subscription.id },
        data: { lastUsedAt: new Date() },
      });
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode;

      if (statusCode === 404 || statusCode === 410) {
        await this.prisma.pushSubscription.delete({ where: { id: subscription.id } });
        return;
      }

      throw error;
    }
  }
}
