import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import type { User } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { hashToken, sessionStore } from './session.store';
import { RegisterDto, LoginDto } from './dto';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      // 409, not 401: the request is well-formed, the address simply exists.
      // A 401 here made a failed sign-up look like a session problem in the UI.
      throw new ConflictException('כתובת אימייל כבר רשומה');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    // The account, its first family and the membership that joins them are one
    // unit: a user whose family failed to be created can sign in and see nothing.
    const { user, family } = await this.prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          displayName: dto.displayName,
          passwordHash,
          preferredLocale: dto.preferredLocale ?? 'he',
        },
      });

      // Every new account starts with its own family so the app is usable immediately.
      const createdFamily = await tx.family.create({
        data: {
          name: `המשפחה של ${dto.displayName}`,
          defaultLocale: dto.preferredLocale ?? 'he',
          defaultCurrency: 'ILS',
          timezone: 'Asia/Jerusalem',
        },
      });

      await tx.familyMembership.create({
        data: { familyId: createdFamily.id, userId: createdUser.id, role: 'OWNER' },
      });

      return { user: createdUser, family: createdFamily };
    });

    return this.createSession(user, family.id);
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('אימייל או סיסמה שגויים');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('אימייל או סיסמה שגויים');
    }

    const familyId = await this.resolveFamilyId(user.id);
    return this.createSession(user, familyId);
  }

  async logout(sessionToken: string) {
    await sessionStore.delete(hashToken(sessionToken));
  }

  async validateSession(sessionToken: string) {
    const session = await sessionStore.get(hashToken(sessionToken));
    if (!session || session.expiresAt < Date.now()) {
      return null;
    }

    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) {
      return null;
    }

    const familyId = session.familyId ?? (await this.resolveFamilyId(user.id));

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      preferredLocale: user.preferredLocale,
      familyId,
    };
  }

  private async resolveFamilyId(userId: string): Promise<string | undefined> {
    const membership = await this.prisma.familyMembership.findFirst({
      where: { userId },
      orderBy: { joinedAt: 'asc' },
      select: { familyId: true },
    });

    return membership?.familyId;
  }

  private async createSession(user: User, familyId?: string) {
    const sessionToken = randomBytes(32).toString('hex');

    await sessionStore.set(hashToken(sessionToken), {
      userId: user.id,
      familyId,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        preferredLocale: user.preferredLocale,
        familyId,
      },
      sessionToken,
    };
  }
}
