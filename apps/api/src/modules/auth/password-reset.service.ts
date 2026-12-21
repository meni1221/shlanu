import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../mail/mail.service';
import { passwordResetMessage } from '../../mail/messages';
import { hashToken, sessionStore } from './session.store';
import { RealtimeGateway } from '../realtime/realtime.gateway';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const INVALID_LINK_MESSAGE = 'קישור איפוס הסיסמה אינו תקף או שפג תוקפו';

/**
 * Forgetting a password, without telling the caller who has an account.
 *
 * `request()` never reveals whether the address exists — the response is the
 * same either way. `reset()` accepts a link once, for an hour, and signs the
 * account out everywhere: if the password was reset because someone else had
 * it, they should not keep the session they opened with it.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    @Optional() private readonly realtime?: RealtimeGateway,
  ) {}

  async request(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user) return;

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    // A new request retires the previous link: two live links to one account is
    // two chances for whoever reads the older mailbox.
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
      this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
      }),
    ]);

    const link = `${this.frontendUrl()}/reset-password?token=${token}`;

    const sent = await this.mail.send(user.email, passwordResetMessage(link));
    if (sent) {
      return;
    }

    // Development prints the link so the flow can be tried without a mail
    // server. Production does not: a log is not a private channel, and whoever
    // reads it could take over the account.
    if (this.config.get('NODE_ENV') === 'production') {
      this.logger.error(
        'A password reset was requested, but mail is not configured, so no message was sent.',
      );
      return;
    }

    this.logger.warn(`Mail is not configured. Password reset link for ${user.email}: ${link}`);
  }

  async reset(token: string, password: string): Promise<void> {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(INVALID_LINK_MESSAGE);
    }

    const user = await this.prisma.user.findUnique({ where: { id: record.userId } });
    if (!user) {
      throw new BadRequestException(INVALID_LINK_MESSAGE);
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, emailVerifiedAt: new Date() },
      }),
      this.prisma.apiToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.oAuthRefreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await sessionStore.deleteForUser(user.id);
    // The sessions are gone; their already-connected sockets must go too,
    // or they keep receiving family events on the old credential.
    await this.realtime?.disconnectUserSockets(user.id);
  }

  private frontendUrl(): string {
    return (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:5173').replace(/\/+$/, '');
  }
}
