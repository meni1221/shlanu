import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import type { Prisma, User } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { withNotificationDefaults } from '../../database/notification-prefs';
import { UpdateProfileDto, UpdatePreferencesDto, ChangePasswordDto } from './dto';
import { hashToken, sessionStore } from '../auth/session.store';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: RealtimeGateway
  ) {}

  private toPublicProfile(user: User) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      preferredLocale: user.preferredLocale,
      timezone: user.timezone,
      notificationPreferences: withNotificationDefaults(user.notificationPreferences),
      createdAt: user.createdAt,
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('משתמש לא נמצא');
    }
    return { data: this.toPublicProfile(user) };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const update: Prisma.UserUpdateInput = {};
    if (dto.displayName !== undefined) update.displayName = dto.displayName;
    if (dto.preferredLocale !== undefined) update.preferredLocale = dto.preferredLocale;
    if (dto.timezone !== undefined) update.timezone = dto.timezone;

    const { count } = await this.prisma.user.updateMany({ where: { id: userId }, data: update });
    if (count === 0) {
      throw new NotFoundException('משתמש לא נמצא');
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return { data: this.toPublicProfile(user) };
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('משתמש לא נמצא');
    }

    const update: Prisma.UserUpdateInput = {};
    if (dto.preferredLocale !== undefined) update.preferredLocale = dto.preferredLocale;
    if (dto.timezone !== undefined) update.timezone = dto.timezone;

    if (dto.notificationPreferences) {
      // One switch at a time is what the settings page sends; the rest of the
      // object has to survive, so the stored values are merged rather than
      // replaced. Defaults fill in anything a row never had.
      const merged = { ...withNotificationDefaults(user.notificationPreferences) };

      for (const [key, value] of Object.entries(dto.notificationPreferences)) {
        if (typeof value === 'boolean' && key in merged) {
          merged[key as keyof typeof merged] = value;
        }
      }

      update.notificationPreferences = merged as Prisma.InputJsonValue;
    }

    const updated = await this.prisma.user.update({ where: { id: userId }, data: update });
    return { data: this.toPublicProfile(updated) };
  }

  /**
   * Changes the password and signs out every other session (and its live
   * sockets). The session that made the change stays signed in; without a
   * known current session, all of them go.
   */
  async changePassword(userId: string, dto: ChangePasswordDto, currentSessionToken?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('משתמש לא נמצא');
    }

    const valid = user.passwordHash
      ? await bcrypt.compare(dto.currentPassword, user.passwordHash)
      : false;
    if (!valid) {
      throw new UnauthorizedException('הסיסמה הנוכחית שגויה');
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('הסיסמה החדשה חייבת להיות שונה מהסיסמה הנוכחית');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash, emailVerifiedAt: new Date() },
      }),
      // A password change must cut off agent access minted before it.
      this.prisma.apiToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.oAuthRefreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    const keepTokenHash = currentSessionToken ? hashToken(currentSessionToken) : undefined;
    await sessionStore.deleteForUserExcept(userId, keepTokenHash);
    await this.realtime?.disconnectUserSockets(userId, keepTokenHash);

    return { success: true };
  }
}
