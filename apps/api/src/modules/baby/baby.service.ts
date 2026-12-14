import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BabyProfile, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { BABY_COLORS, DEFAULT_BABY_COLOR } from './baby-colors';
import { CreateBabyLogDto, UpdateBabyLogDto } from './dto/index';
import { CreateBabyProfileDto, UpdateBabyProfileDto } from './dto/index';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { PageQueryDto, resolvePage, toPage } from '../../pagination/pagination';

const DEFAULT_BABY_DISPLAY_NAME = 'התינוק/ת שלי';

@Injectable()
export class BabyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /** Every baby of the family, oldest first — the order the switcher shows. */
  async listProfiles(familyId: string) {
    const profiles = await this.prisma.babyProfile.findMany({
      where: { familyId },
      orderBy: { createdAt: 'asc' },
    });

    return { data: profiles };
  }

  async createProfile(familyId: string, dto: CreateBabyProfileDto) {
    const profile = await this.prisma.babyProfile.create({
      data: {
        familyId,
        displayName: dto.displayName,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
        color: dto.color ?? (await this.nextFreeColor(familyId)),
        trackingEnabled: dto.trackingEnabled ?? true,
      },
    });

    this.realtime.emitBabyProfileCreated(familyId, profile);
    return { data: profile };
  }

  async updateProfile(familyId: string, profileId: string, dto: UpdateBabyProfileDto) {
    const update: Prisma.BabyProfileUpdateInput = {};

    if (dto.displayName !== undefined) update.displayName = dto.displayName;
    if (dto.dateOfBirth !== undefined) update.dateOfBirth = new Date(dto.dateOfBirth);
    if (dto.color !== undefined) update.color = dto.color;
    if (dto.trackingEnabled !== undefined) update.trackingEnabled = dto.trackingEnabled;

    const { count } = await this.prisma.babyProfile.updateMany({
      where: { id: profileId, familyId },
      data: update,
    });

    if (count === 0) {
      throw new NotFoundException('פרופיל תינוק לא נמצא');
    }

    const profile = await this.prisma.babyProfile.findUniqueOrThrow({ where: { id: profileId } });
    this.realtime.emitBabyProfileUpdated(familyId, profile);
    return { data: profile };
  }

  async deleteProfile(familyId: string, profileId: string) {
    const profile = await this.prisma.babyProfile.findFirst({
      where: { id: profileId, familyId },
    });

    if (!profile) {
      throw new NotFoundException('פרופיל תינוק לא נמצא');
    }

    // A log whose baby is gone is a row nobody can attribute to anyone, so it
    // leaves with the profile. The count goes back to the caller, which warns
    // about it before asking.
    const [logs] = await this.prisma.$transaction([
      this.prisma.babyLog.deleteMany({ where: { familyId, babyProfileId: profileId } }),
      this.prisma.babyProfile.delete({ where: { id: profileId } }),
    ]);

    this.realtime.emitBabyProfileDeleted(familyId, profileId);
    return { success: true, deletedLogs: logs.count };
  }

  /** The first colour nobody is using yet, so twins look different by default. */
  private async nextFreeColor(familyId: string): Promise<string> {
    const used = await this.prisma.babyProfile.findMany({
      where: { familyId },
      select: { color: true },
    });
    const taken = new Set(used.map((profile) => profile.color));

    return BABY_COLORS.find((color) => !taken.has(color)) ?? DEFAULT_BABY_COLOR;
  }

  /**
   * The baby a new log belongs to.
   *
   * With no id: an empty family gets the default profile created for it, a
   * family with one baby logs for that baby — and a family with twins has to
   * say which one, rather than have the entry filed under the wrong child.
   */
  private async resolveProfile(
    familyId: string,
    babyProfileId?: string,
  ): Promise<BabyProfile> {
    if (babyProfileId) {
      const found = await this.prisma.babyProfile.findFirst({
        where: { id: babyProfileId, familyId },
      });

      if (!found) {
        throw new NotFoundException('פרופיל תינוק לא נמצא');
      }

      return found;
    }

    const profiles = await this.prisma.babyProfile.findMany({
      where: { familyId },
      orderBy: { createdAt: 'asc' },
      take: 2,
    });

    if (profiles.length === 0) {
      return this.prisma.babyProfile.create({
        data: {
          familyId,
          displayName: DEFAULT_BABY_DISPLAY_NAME,
          color: DEFAULT_BABY_COLOR,
          trackingEnabled: true,
        },
      });
    }

    if (profiles.length > 1) {
      throw new BadRequestException('נדרש לבחור תינוק/ת לרשומה');
    }

    return profiles[0];
  }

  /** The timeline, newest first, optionally for one baby only. */
  async getLogs(familyId: string, query: PageQueryDto = {}, babyProfileId?: string) {
    const { limit, offset } = resolvePage(query);

    const logs = await this.prisma.babyLog.findMany({
      where: { familyId, babyProfileId },
      orderBy: { occurredAt: 'desc' },
      skip: offset,
      take: limit + 1,
    });

    return toPage(logs, limit);
  }

  async createLog(familyId: string, userId: string, dto: CreateBabyLogDto) {
    const profile = await this.resolveProfile(familyId, dto.babyProfileId);

    const log = await this.prisma.babyLog.create({
      data: {
        familyId,
        babyProfileId: profile.id,
        type: dto.type,
        occurredAt: new Date(dto.occurredAt),
        endedAt: dto.endedAt ? new Date(dto.endedAt) : null,
        details: dto.details as Prisma.InputJsonValue | undefined,
        note: dto.note ?? null,
        createdByUserId: userId,
      },
    });

    this.realtime.emitBabyLogCreated(familyId, log);
    return { data: log };
  }

  async updateLog(familyId: string, logId: string, dto: UpdateBabyLogDto) {
    const update: Prisma.BabyLogUncheckedUpdateInput = {};

    if (dto.type !== undefined) update.type = dto.type;
    if (dto.occurredAt !== undefined) update.occurredAt = new Date(dto.occurredAt);
    if (dto.endedAt !== undefined) update.endedAt = new Date(dto.endedAt);
    if (dto.note !== undefined) update.note = dto.note;
    if (dto.details !== undefined) update.details = dto.details as Prisma.InputJsonValue;

    const { count } = await this.prisma.babyLog.updateMany({
      where: { id: logId, familyId },
      data: update,
    });

    if (count === 0) {
      throw new NotFoundException('רשומה לא נמצאה');
    }

    const log = await this.prisma.babyLog.findUniqueOrThrow({ where: { id: logId } });
    this.realtime.emitBabyLogUpdated(familyId, log);
    return { data: log };
  }

  async deleteLog(familyId: string, logId: string) {
    const { count } = await this.prisma.babyLog.deleteMany({ where: { id: logId, familyId } });
    if (count === 0) {
      throw new NotFoundException('רשומה לא נמצאה');
    }

    this.realtime.emitBabyLogDeleted(familyId, logId);
    return { success: true };
  }
}
