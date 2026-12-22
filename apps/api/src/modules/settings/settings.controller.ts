import {
  Controller,
  Delete,
  Get,
  Post,
  Patch,
  Body,
  Req,
  Res,
  UnauthorizedException,
  HttpCode,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiOperation, ApiBody, ApiProduces, ApiResponse } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { SettingsService } from './settings.service';
import { AccountService } from './account.service';
import { ExportJobsService, serializeExportJob } from './export-jobs.service';
import { buildAccountWorkbook } from '../../export';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiData,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  UserProfileDto,
} from '../../api-docs';
import { SESSION_COOKIE_OPTIONS } from '../auth/session-cookie';
import {
  UpdateProfileDto,
  UpdatePreferencesDto,
  ChangePasswordDto,
  DeleteAccountDto,
} from './dto';

@ApiTags('settings')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly accountService: AccountService,
    private readonly exportJobs: ExportJobsService,
  ) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get user profile settings' })
  @ApiData(UserProfileDto)
  async getProfile(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.settingsService.getProfile(user.id);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update user profile' })
  @ApiBody({ type: UpdateProfileDto })
  @ApiData(UserProfileDto, 'The profile after the update.')
  async updateProfile(@Body() body: UpdateProfileDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.settingsService.updateProfile(user.id, body);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update user preferences' })
  @ApiBody({ type: UpdatePreferencesDto })
  @ApiData(UserProfileDto, 'The profile after the update.')
  async updatePreferences(@Body() body: UpdatePreferencesDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.settingsService.updatePreferences(user.id, body);
  }

  @Post('password')
  @ApiOperation({ summary: 'Change the current user password' })
  @ApiBody({ type: ChangePasswordDto })
  @ApiSuccess('The password was changed.')
  @ApiResponse({
    status: StatusCodes.UNAUTHORIZED,
    description: 'The current password is wrong.',
  })
  @ApiResponse({
    status: StatusCodes.BAD_REQUEST,
    description: 'The new password is the same as the current one.',
  })
  async changePassword(@Body() body: ChangePasswordDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.settingsService.changePassword(user.id, body, req.cookies?.session);
  }

  @Get('export')
  @ApiOperation({ summary: 'Download the account and its family data as an Excel workbook' })
  @ApiProduces('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  @ApiResponse({
    status: StatusCodes.OK,
    description:
      'An .xlsx file in Hebrew, one sheet per kind of data. It contains no password material.',
  })
  async exportAccount(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');

    const exported = await this.accountService.export(user.id, user.familyId);
    const workbook = await buildAccountWorkbook(exported);
    const stamp = new Date().toISOString().slice(0, 10);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="shlanu-export-${stamp}.xlsx"`);
    res.setHeader('Content-Length', String(workbook.length));
    res.end(workbook);
  }

  /**
   * Async variant of the export: 202 Accepted with a Location header for
   * the job; poll GET /api/v1/jobs/:id, then download
   * GET /api/v1/jobs/:id/result. Jobs expire after fifteen minutes.
   */
  @Post('export/jobs')
  @HttpCode(StatusCodes.ACCEPTED)
  @ApiOperation({ summary: 'Start an async account-export job (202 + Location)' })
  @ApiResponse({ status: StatusCodes.ACCEPTED, description: 'Job accepted; poll the Location URL.' })
  async startExportJob(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    const job = this.exportJobs.start(user.id, async () => {
      const exported = await this.accountService.export(user.id, user.familyId);
      const workbook = await buildAccountWorkbook(exported);
      const stamp = new Date().toISOString().slice(0, 10);
      return { workbook, filename: `shlanu-export-${stamp}.xlsx` };
    });
    res.setHeader('Location', `/api/v1/jobs/${job.id}`);
    return { data: serializeExportJob(job) };
  }

  @Delete('account')
  @ApiOperation({ summary: 'Delete the account (and the family, if it has no other members)' })
  @ApiBody({ type: DeleteAccountDto })
  @ApiSuccess('The account was deleted and the session cookie cleared.')
  @ApiResponse({
    status: StatusCodes.UNAUTHORIZED,
    description: 'The password is wrong.',
  })
  async deleteAccount(
    @Body() body: DeleteAccountDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');

    const result = await this.accountService.deleteAccount(user.id, body.password);
    res.clearCookie('session', SESSION_COOKIE_OPTIONS);

    return result;
  }
}
