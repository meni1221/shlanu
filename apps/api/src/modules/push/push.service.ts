import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import type { PushSubscription } from '@prisma/client';
import * as webpush from 'web-push';
import { PrismaService } from '../../database/prisma.service';
import { withNotificationDefaults } from '../../database/notification-prefs';
import type { SubscribeDto } from './dto';
import { isPushEnabledFor } from './push-preference';
import {
  isAllowedPushEndpoint,
  isValidPushKeys,
  MAX_PUSH_SUBSCRIPTIONS_PER_USER,
} from './push-endpoint';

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
   * Stores a device.
   *
   * The endpoint is a URL this server will later POST to, so it must belong
   * to a known browser push service (see `push-endpoint.ts`) — anything else
   * is an SSRF attempt, not a device. The keys are checked by shape, one
   * account may register a bounded number of devices, and an endpoint that
   * already belongs to a different account is never reassigned: knowing
   * someone's endpoint must not let you steal or silence their device.
   * Re-registering your own device updates its row in place.
   */
  async subscribe(userId: string, dto: SubscribeDto, userAgent?: string) {
    if (!isAllowedPushEndpoint(dto.endpoint)) {
      throw new BadRequestException('כתובת ה-push אינה של שירות התראות מוכר');
    }
    if (!isValidPushKeys(dto.keys ?? {})) {
      throw new BadRequestException('מפתחות ההתראות אינם תקינים');
    }

    const data = {
      p256dh: dto.keys.p256dh,
      auth: dto.keys.auth,
      userAgent: userAgent?.slice(0, 255) ?? null,
    };

    const existing = await this.prisma.pushSubscription.findUnique({
      where: { endpoint: dto.endpoint },
      select: { userId: true },
    });

    if (existing) {
      if (existing.userId !== userId) {
        throw new ConflictException('המכשיר הזה כבר רשום לחשבון אחר');
      }
      await this.prisma.pushSubscription.update({
        where: { endpoint: dto.endpoint },
        data,
      });
      return { success: true as const };
    }

    const count = await this.prisma.pushSubscription.count({ where: { userId } });
    if (count >= MAX_PUSH_SUBSCRIPTIONS_PER_USER) {
      throw new BadRequestException(
        `אפשר לרשום עד ${MAX_PUSH_SUBSCRIPTIONS_PER_USER} מכשירים להתראות`
      );
    }

    try {
      await this.prisma.pushSubscription.create({
        data: { userId, endpoint: dto.endpoint, ...data },
      });
    } catch (error) {
      // Lost a race with another registration of the same endpoint: the
      // unique constraint kept the first owner, so report it the same way
      // as the check above instead of leaking a 500.
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('המכשיר הזה כבר רשום לחשבון אחר');
      }
      throw error;
    }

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
    // Rows stored before the allowlist existed may point anywhere; never
    // POST to them, and drop them so the check is not repeated forever.
    if (!isAllowedPushEndpoint(subscription.endpoint)) {
      this.logger.warn('Dropping a push subscription with a disallowed endpoint');
      await this.prisma.pushSubscription
        .delete({ where: { id: subscription.id } })
        .catch(() => undefined);
      return;
    }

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
