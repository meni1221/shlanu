import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { BabyService } from './baby.service';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiCreatedData,
  ApiData,
  ApiList,
  ApiNotFound,
  ApiPagination,
  ApiRawList,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  BabyLogDto,
  BabyProfileDto,
  DeleteProfileResultDto,
} from '../../api-docs';
import { PageQueryDto } from '../../pagination/pagination';
import {
  CreateBabyLogDto,
  UpdateBabyLogDto,
  CreateBabyProfileDto,
  UpdateBabyProfileDto,
} from './dto/index';

@ApiTags('baby')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/baby')
export class BabyController {
  constructor(private readonly babyService: BabyService) {}

  @Get('profiles')
  @ApiOperation({ summary: 'List the babies of the family' })
  @ApiRawList(BabyProfileDto)
  async listProfiles(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.listProfiles(user.familyId);
  }

  @Post('profiles')
  @ApiOperation({ summary: 'Add a baby to the family' })
  @ApiBody({ type: CreateBabyProfileDto })
  @ApiCreatedData(BabyProfileDto)
  async createProfile(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) body: CreateBabyProfileDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.createProfile(user.familyId, body);
  }

  @Patch('profiles/:id')
  @ApiOperation({ summary: 'Update one baby' })
  @ApiParam({ name: 'id', type: String })
  @ApiBody({ type: UpdateBabyProfileDto })
  @ApiData(BabyProfileDto)
  @ApiNotFound('baby')
  async updateProfile(
    @Param('id') id: string,
    @Body(new ValidationPipe({ whitelist: true, transform: true })) body: UpdateBabyProfileDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.updateProfile(user.familyId, id, body);
  }

  @Delete('profiles/:id')
  @ApiOperation({ summary: 'Delete a baby and the log entries recorded for them' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'The baby and their log entries were deleted.',
    type: DeleteProfileResultDto,
  })
  @ApiNotFound('baby')
  async deleteProfile(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.deleteProfile(user.familyId, id);
  }

  @Get('logs')
  @ApiOperation({ summary: 'List baby log entries, optionally of one baby' })
  @ApiQuery({ name: 'babyProfileId', required: false, type: String })
  @ApiPagination()
  @ApiList(BabyLogDto)
  async getLogs(
    @Query('babyProfileId') babyProfileId: string | undefined,
    @Query() query: PageQueryDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.getLogs(user.familyId, query, babyProfileId);
  }

  @Post('logs')
  @ApiOperation({ summary: 'Create a baby log entry' })
  @ApiBody({ type: CreateBabyLogDto })
  @ApiCreatedData(BabyLogDto)
  @ApiResponse({
    status: StatusCodes.BAD_REQUEST,
    description:
      'The family has more than one baby and no `babyProfileId` was sent — the API never guesses whose entry it is.',
  })
  async createLog(
    @Body(new ValidationPipe({ whitelist: true, transform: true })) body: CreateBabyLogDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.createLog(user.familyId, user.id, body);
  }

  @Patch('logs/:id')
  @ApiOperation({ summary: 'Update a baby log entry' })
  @ApiParam({ name: 'id', type: String })
  @ApiData(BabyLogDto)
  @ApiNotFound('log entry')
  async updateLog(
    @Param('id') id: string,
    @Body() body: UpdateBabyLogDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.updateLog(user.familyId, id, body);
  }

  @Delete('logs/:id')
  @ApiOperation({ summary: 'Delete a baby log entry' })
  @ApiParam({ name: 'id', type: String })
  @ApiSuccess('The entry was deleted.')
  @ApiNotFound('log entry')
  async deleteLog(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.babyService.deleteLog(user.familyId, id);
  }
}
