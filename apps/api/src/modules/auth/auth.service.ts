import {
  Injectable,
  Logger,
  UnauthorizedException,
  ConflictException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { randomBytes } from 'crypto';
import type { User } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { GoogleCalendarService } from '../calendar/google-calendar.service';
import { hashToken, sessionStore } from './session.store';
import { RegisterDto, LoginDto, GoogleLoginDto, GoogleCodeDto } from './dto';
import { countryFromTimezone, knownTimezone } from './country-from-timezone';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { MailService } from '../../mail/mail.service';
import { welcomeMessage } from '../../mail/messages';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const WELCOME_INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly googleCalendar: GoogleCalendarService,
    private readonly mail: MailService,
    @Optional() private readonly realtime?: RealtimeGateway
  ) {}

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
          timezone: knownTimezone(dto.timezone) ?? 'Asia/Jerusalem',
          countryCode: countryFromTimezone(dto.timezone),
        },
      });

      // Every new account starts with its own family so the app is usable immediately.
      const createdFamily = await tx.family.create({
        data: {
          name: `המשפחה של ${dto.displayName}`,
          defaultLocale: dto.preferredLocale ?? 'he',
          defaultCurrency: 'ILS',
          timezone: knownTimezone(dto.timezone) ?? 'Asia/Jerusalem',
        },
      });

      await tx.familyMembership.create({
        data: { familyId: createdFamily.id, userId: createdUser.id, role: 'OWNER' },
      });

      return { user: createdUser, family: createdFamily };
    });

    await this.sendWelcomeEmail(user, family.id);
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

    await this.fillCountryIfUnknown(user, dto.timezone);
    const familyId = await this.resolveFamilyId(user.id);
    return this.createSession(user, familyId);
  }

  /**
   * Records the coarse country once, from the device timezone, so the
   * operator can see aggregate users per country. Existing accounts fill in
   * on their next sign-in; a known country is never overwritten, and no IP
   * address or precise location is stored.
   */
  private async fillCountryIfUnknown(user: User, timezone?: string): Promise<void> {
    if (user.countryCode) return;
    const countryCode = countryFromTimezone(timezone);
    if (!countryCode) return;
    await this.prisma.user.update({ where: { id: user.id }, data: { countryCode } });
    user.countryCode = countryCode;
  }

  /**
   * Signs in with a Google ID token.
   *
   * Google vouches for the address; the password never leaves the account. A
   * known address signs into its existing family, a pending invitation for the
   * same address is honoured instead of creating a second family, and only a
   * genuinely new address starts one of its own.
   */
  async loginWithGoogle(dto: GoogleLoginDto) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new ServiceUnavailableException('התחברות עם Google אינה מוגדרת בשרת');
    }

    const payload = await this.verifyGoogleCredential(dto.credential, clientId);
    const { user, familyId } = await this.signInWithGooglePayload(payload, dto.timezone);
    return this.createSession(user, familyId);
  }

  /**
   * Sign-up with Google through the authorization-code flow: the consent
   * screen also asks for the calendar scope, so a new family starts synced.
   * Declining the calendar scope still creates the account — the connection
   * is simply skipped and can be added later from the calendar screen.
   * Plain sign-in keeps the ID-token flow and asks for nothing extra.
   */
  async registerWithGoogleCode(dto: GoogleCodeDto) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new ServiceUnavailableException('התחברות עם Google אינה מוגדרת בשרת');
    }

    let tokens;
    try {
      tokens = await this.googleCalendar.exchangeSignupCode(dto.code);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new UnauthorizedException('ההרשמה עם Google נכשלה, נסו שוב');
    }
    if (!tokens.idToken) {
      throw new UnauthorizedException('ההרשמה עם Google נכשלה, נסו שוב');
    }

    const payload = await this.verifyGoogleCredential(tokens.idToken, clientId);
    const { user, familyId } = await this.signInWithGooglePayload(payload, dto.timezone);

    let calendarConnected = false;
    if (familyId) {
      try {
        calendarConnected = await this.googleCalendar.connectFromSignup(
          familyId,
          user.id,
          user.email,
          tokens
        );
      } catch (error) {
        // The account exists either way; a calendar failure must not undo it.
        this.logger.warn(
          `Connecting Google Calendar at sign-up failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`
        );
      }
    }

    const session = await this.createSession(user, familyId);
    return { ...session, calendarConnected };
  }

  private async signInWithGooglePayload(
    payload: TokenPayload,
    timezone?: string
  ): Promise<{ user: User; familyId?: string }> {
    const email = payload.email?.toLowerCase().trim();
    if (!email || payload.email_verified !== true) {
      throw new UnauthorizedException('חשבון ה-Google לא חשף כתובת אימייל מאומתת');
    }

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (!existing.emailVerifiedAt) {
        // Google just proved mailbox ownership. A password set before that
        // proof may belong to someone who pre-registered the address
        // (account pre-hijacking), so it is cleared with every session and
        // agent token minted under it. The owner can set a new password
        // through the reset link, which also marks the address verified.
        await this.prisma.$transaction([
          this.prisma.user.update({
            where: { id: existing.id },
            data: { passwordHash: null, emailVerifiedAt: new Date() },
          }),
          this.prisma.session.deleteMany({ where: { userId: existing.id } }),
          this.prisma.apiToken.updateMany({
            where: { userId: existing.id, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
          this.prisma.oAuthRefreshToken.updateMany({
            where: { userId: existing.id, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
        ]);
      }
      await this.fillCountryIfUnknown(existing, timezone);
      const familyId = await this.resolveFamilyId(existing.id);
      return { user: existing, familyId };
    }

    const displayName =
      payload.name?.trim() || payload.given_name?.trim() || email.split('@')[0];

    // An invitation that arrived before the first sign-in wins: the person was
    // asked to join a family, so starting a new one would strand the invite.
    const invitation = await this.prisma.familyInvitation.findFirst({
      where: {
        email,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'asc' },
    });

    const user = await this.prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
            email,
            displayName,
            preferredLocale: 'he',
            emailVerifiedAt: new Date(),
            timezone: knownTimezone(timezone) ?? 'Asia/Jerusalem',
            countryCode: countryFromTimezone(timezone),
          },
      });

      if (invitation) {
        await tx.familyMembership.create({
          data: { familyId: invitation.familyId, userId: createdUser.id, role: invitation.role },
        });
        await tx.familyInvitation.update({
          where: { id: invitation.id },
          data: { acceptedAt: new Date() },
        });
        return createdUser;
      }

      const family = await tx.family.create({
        data: {
          name: `המשפחה של ${displayName}`,
          defaultLocale: 'he',
          defaultCurrency: 'ILS',
          timezone: knownTimezone(timezone) ?? 'Asia/Jerusalem',
        },
      });
      await tx.familyMembership.create({
        data: { familyId: family.id, userId: createdUser.id, role: 'OWNER' },
      });

      return createdUser;
    });

    const familyId = invitation?.familyId ?? (await this.resolveFamilyId(user.id));
    if (!invitation && familyId) {
      await this.sendWelcomeEmail(user, familyId);
    }
    return { user, familyId };
  }

  private async sendWelcomeEmail(user: User, familyId: string): Promise<void> {
    try {
      const rawToken = randomBytes(32).toString('hex');
      await this.prisma.familyInvitation.create({
        data: {
          familyId,
          email: null,
          channel: 'LINK',
          role: 'MEMBER',
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + WELCOME_INVITATION_TTL_MS),
          createdByUserId: user.id,
        },
      });
      const base = (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
      const sent = await this.mail.send(
        user.email,
        welcomeMessage({
          displayName: user.displayName,
          inviteLink: `${base}/invite/${rawToken}`,
          appLink: `${base}/app`,
        })
      );
      if (!sent) {
        this.logger.warn('Welcome email was not sent: mail is not configured or was refused.');
      }
    } catch (error) {
      this.logger.warn(
        `Sending the welcome email failed: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }
  }

  private async verifyGoogleCredential(credential: string, clientId: string) {
    try {
      const ticket = await new OAuth2Client(clientId).verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      const payload = ticket.getPayload();
      if (!payload) {
        throw new Error('empty payload');
      }
      return payload;
    } catch {
      // A wrong audience, an expired token and a malformed signature all mean
      // the same thing to the caller: this is not a Google sign-in we trust.
      throw new UnauthorizedException('התחברות עם Google נכשלה');
    }
  }

  async logout(sessionToken: string) {
    const tokenHash = hashToken(sessionToken);
    const session = await sessionStore.get(tokenHash);
    await sessionStore.delete(tokenHash);
    if (session) {
      await this.realtime?.disconnectSessionSockets(session.userId, tokenHash);
    }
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
