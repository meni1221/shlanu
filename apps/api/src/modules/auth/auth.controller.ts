import {
  Controller,
  Post,
  Body,
  Res,
  Req,
  Get,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiResponse } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import {
  RegisterDto,
  LoginDto,
  GoogleLoginDto,
  GoogleCodeDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto/index';
import { Response, Request } from 'express';
import { ValidationPipe } from '@nestjs/common';
import {
  ApiPlain,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  AuthSessionDto,
  SessionUserDto,
  SuccessResponseDto,
} from '../../api-docs';
import { SESSION_COOKIE_OPTIONS, SESSION_MAX_AGE_MS } from './session-cookie';

const SESSION_COOKIE_HEADER = {
  'Set-Cookie': {
    description: '`session=<opaque token>; HttpOnly; SameSite=Lax; Path=/`',
    schema: { type: 'string' },
  },
} as const;

@ApiTags('auth')
@ApiStandardErrors()
@Controller('api/v1/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Post('register')
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Creates the account and its first family, signs the caller in, and sets the session cookie.',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({
    status: StatusCodes.CREATED,
    description: 'The account was created and is now signed in.',
    type: AuthSessionDto,
    headers: SESSION_COOKIE_HEADER,
  })
  @ApiResponse({
    status: StatusCodes.CONFLICT,
    description: 'That email address already has an account.',
  })
  async register(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) dto: RegisterDto,
    @Res() res: Response
  ) {
    const { sessionToken, ...body } = await this.authService.register(dto);
    this.issueSession(res, sessionToken);
    // The token travels only in the HttpOnly cookie: a copy in the JSON body
    // would hand it back to any script that can read the response.
    res.json(body);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiBody({ type: LoginDto })
  @ApiPlain(AuthSessionDto, 'The signed-in user; sets the session cookie.')
  @ApiResponse({ status: StatusCodes.UNAUTHORIZED, description: 'The email or password is wrong.' })
  // A login creates a session, not a resource: 200, not Nest's POST default.
  @HttpCode(StatusCodes.OK)
  async login(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) dto: LoginDto,
    @Res() res: Response
  ) {
    const { sessionToken, ...body } = await this.authService.login(dto);
    this.issueSession(res, sessionToken);
    res.json(body);
  }

  @Post('google')
  @ApiOperation({
    summary: 'Sign in with Google',
    description:
      'Verifies the ID token issued by Google Identity Services, then creates or reuses the account and sets the session cookie.',
  })
  @ApiBody({ type: GoogleLoginDto })
  @ApiPlain(AuthSessionDto, 'The signed-in user; sets the session cookie.')
  @ApiResponse({
    status: StatusCodes.UNAUTHORIZED,
    description: 'The token is invalid, expired, or has no verified email.',
  })
  @ApiResponse({
    status: StatusCodes.SERVICE_UNAVAILABLE,
    description: 'GOOGLE_CLIENT_ID is not configured on this server.',
  })
  // Signing in creates a session, not a resource: 200, like `login`.
  @HttpCode(StatusCodes.OK)
  async google(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) dto: GoogleLoginDto,
    @Res() res: Response
  ) {
    const { sessionToken, ...body } = await this.authService.loginWithGoogle(dto);
    this.issueSession(res, sessionToken);
    res.json(body);
  }

  @Post('google/code')
  @ApiOperation({
    summary: 'Sign up with Google, optionally connecting the calendar',
    description:
      'Exchanges the authorization code from the sign-up consent screen. When the calendar scope was granted, the family calendar is connected and synced from the start; declining it still creates the account.',
  })
  @ApiBody({ type: GoogleCodeDto })
  @ApiPlain(AuthSessionDto, 'The signed-in user; sets the session cookie.')
  @ApiResponse({
    status: StatusCodes.UNAUTHORIZED,
    description: 'The code is invalid or expired, or has no verified email.',
  })
  @HttpCode(StatusCodes.OK)
  async googleCode(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) dto: GoogleCodeDto,
    @Res() res: Response
  ) {
    const { sessionToken, ...body } = await this.authService.registerWithGoogleCode(dto);
    this.issueSession(res, sessionToken);
    res.json(body);
  }

  @Post('forgot-password')
  @ApiOperation({
    summary: 'Send a password reset link',
    description:
      'Answers the same way whether or not the address has an account. Without SMTP configured the link is only written to the server log in development.',
  })
  @ApiBody({ type: ForgotPasswordDto })
  @ApiResponse({
    status: StatusCodes.ACCEPTED,
    description: 'The request was accepted.',
    type: SuccessResponseDto,
  })
  @HttpCode(StatusCodes.ACCEPTED)
  async forgotPassword(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) dto: ForgotPasswordDto
  ) {
    await this.passwordReset.request(dto.email);
    return { success: true };
  }

  @Post('reset-password')
  @ApiOperation({
    summary: 'Set a new password with a reset token',
    description: 'Every existing session is revoked once the password changes.',
  })
  @ApiBody({ type: ResetPasswordDto })
  @ApiResponse({
    status: StatusCodes.BAD_REQUEST,
    description: 'The token is unknown, already used, or expired.',
  })
  @ApiSuccess('The password was changed.')
  @HttpCode(StatusCodes.OK)
  async resetPassword(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) dto: ResetPasswordDto
  ) {
    await this.passwordReset.reset(dto.token, dto.password);
    return { success: true };
  }

  @Post('logout')
  @ApiOperation({ summary: 'Logout current user', description: 'Clears the session cookie.' })
  @ApiSuccess('The session was ended and the cookie cleared.')
  @HttpCode(StatusCodes.OK)
  async logout(@Req() req: Request, @Res() res: Response) {
    const token = req.cookies?.session;
    if (token) {
      await this.authService.logout(token);
    }
    // Cleared with the very same attributes it was issued with, otherwise
    // browsers keep a cookie that no longer resolves to a session.
    res.clearCookie('session', SESSION_COOKIE_OPTIONS);
    res.json({ success: true });
  }

  @Get('me')
  @ApiOperation({ summary: 'Get current user' })
  @ApiSessionAuth()
  @ApiPlain(SessionUserDto, 'The user behind the session cookie.')
  async me(@Req() req: Request) {
    const token = req.cookies?.session;
    const user = token ? await this.authService.validateSession(token) : null;

    if (!user) {
      throw new UnauthorizedException('נדרשת התחברות');
    }

    return user;
  }

  /**
   * One place decides how the session cookie is written, so password login,
   * registration and Google sign-in cannot drift apart.
   */
  private issueSession(res: Response, sessionToken: string) {
    res.cookie('session', sessionToken, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: SESSION_MAX_AGE_MS,
    });
  }
}
