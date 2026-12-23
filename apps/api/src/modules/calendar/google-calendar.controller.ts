import {
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiHeader, ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { GoogleCalendarService, STATE_NONCE_COOKIE, STATE_TTL_MS } from './google-calendar.service';
import { isSchedulerRequestAuthorized } from '../digest/digest-secret';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiData,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  GoogleCalendarStatusDto,
  GoogleCalendarSyncResultDto,
} from '../../api-docs';

@ApiTags('calendar')
@Controller('api/v1/calendar/google')
export class GoogleCalendarController {
  constructor(private readonly googleCalendarService: GoogleCalendarService) {}

  @Get('status')
  @ApiSessionAuth()
  @ApiStandardErrors()
  @ApiOperation({ summary: 'Whether the family calendar is connected to Google Calendar' })
  @ApiData(GoogleCalendarStatusDto)
  async getStatus(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.googleCalendarService.getStatus(user.familyId, user.id);
  }

  @Get('connect')
  @ApiSessionAuth()
  @ApiStandardErrors()
  @ApiOperation({ summary: 'Start the Google Calendar OAuth flow (owner only)' })
  @ApiResponse({ status: StatusCodes.FORBIDDEN, description: 'Only the family owner can connect.' })
  @ApiResponse({ status: StatusCodes.SERVICE_UNAVAILABLE, description: 'Google Calendar is not configured on this server.' })
  async connect(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    const { data, nonce } = await this.googleCalendarService.beginConnect(user.familyId, user.id);
    res.cookie(STATE_NONCE_COOKIE, nonce, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/calendar/google/callback',
      maxAge: STATE_TTL_MS,
    });
    return { data };
  }

  @Post('sync')
  @HttpCode(StatusCodes.OK)
  @ApiSessionAuth()
  @ApiStandardErrors()
  @ApiOperation({ summary: 'Push local events and pull Google Calendar changes now (owner only)' })
  @ApiData(GoogleCalendarSyncResultDto)
  @ApiResponse({ status: StatusCodes.FORBIDDEN, description: 'Only the family owner can sync.' })
  async sync(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.googleCalendarService.syncNow(user.familyId, user.id);
  }

  @Post('sync/run')
  @HttpCode(StatusCodes.OK)
  @ApiStandardErrors()
  @ApiOperation({
    summary: 'Sync every stale Google Calendar connection (scheduler only)',
    description:
      'Called by the Cloudflare Worker cron every fifteen minutes, not by a browser: every family connection whose last sync is stale is synced, oldest first, and one failure never stops the rest. Unlike the digest route this stays closed until DIGEST_SECRET is set, because it does real work on demand. Answers how many connections synced and how many failed.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: true,
    description: 'The shared secret from `DIGEST_SECRET`. The route is closed without it.',
  })
  async syncRun(@Headers('x-digest-secret') secret?: string) {
    if (!isSchedulerRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }
    return this.googleCalendarService.syncDueConnections();
  }

  @Delete()
  @ApiSessionAuth()
  @ApiStandardErrors()
  @ApiOperation({ summary: 'Disconnect Google Calendar from the family (owner only)' })
  @ApiSuccess('Google Calendar was disconnected.')
  @ApiResponse({ status: StatusCodes.FORBIDDEN, description: 'Only the family owner can disconnect.' })
  async disconnect(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.googleCalendarService.disconnect(user.familyId, user.id);
  }

  @Get('callback')
  @ApiOperation({
    summary: 'Google OAuth redirect target',
    security: [],
    description: 'Public redirect endpoint; the signed state parameter identifies the family and owner.',
  })
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response
  ) {
    const nonce = (req as AuthenticatedRequest & { cookies?: Record<string, string> }).cookies?.[
      STATE_NONCE_COOKIE
    ];
    const url = await this.googleCalendarService.handleCallback(code, state, error, nonce);
    res.clearCookie(STATE_NONCE_COOKIE, { path: '/api/v1/calendar/google/callback' });
    res.redirect(StatusCodes.MOVED_TEMPORARILY, url);
  }
}
