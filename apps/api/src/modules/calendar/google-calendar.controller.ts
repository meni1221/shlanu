import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { GoogleCalendarService } from './google-calendar.service';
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
  async connect(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.googleCalendarService.beginConnect(user.familyId, user.id);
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
    @Res() res: Response
  ) {
    const url = await this.googleCalendarService.handleCallback(code, state, error);
    res.redirect(StatusCodes.MOVED_TEMPORARILY, url);
  }
}
