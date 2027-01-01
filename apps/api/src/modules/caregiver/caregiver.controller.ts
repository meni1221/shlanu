import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CaregiverService } from './caregiver.service';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { ApiSessionAuth, ApiStandardErrors } from '../../api-docs';
import { PageQueryDto } from '../../pagination/pagination';
import { CreateBabyLogDto } from '../baby/dto/index';
import { AcceptCaregiverInvitationDto, CreateCaregiverInvitationDto } from './dto/index';

const pipe = new ValidationPipe({ whitelist: true, transform: true });

/**
 * Caregiver endpoints. Parents manage invitations and access for their own
 * family; a caregiver reads and logs only the babies they were invited to.
 * There is deliberately no caregiver route into any other family data.
 */
@ApiTags('caregiver')
@ApiStandardErrors()
@Controller('api/v1/caregiver')
export class CaregiverController {
  constructor(private readonly caregiver: CaregiverService) {}

  private user(req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException('נדרשת התחברות');
    return req.user;
  }

  @Post('invitations')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'Invite a caregiver to one baby of the family' })
  @ApiBody({ type: CreateCaregiverInvitationDto })
  async createInvitation(
    @Body(pipe) body: CreateCaregiverInvitationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = this.user(req);
    return this.caregiver.createInvitation(user.familyId, user.id, body);
  }

  @Get('invitations/preview')
  @ApiOperation({ summary: 'Preview a caregiver invitation link' })
  @ApiQuery({ name: 'token', required: true, type: String })
  async previewInvitation(@Query('token') token: string) {
    return this.caregiver.previewInvitation(token);
  }

  @Post('invitations/accept')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'Accept a caregiver invitation for one baby' })
  @ApiBody({ type: AcceptCaregiverInvitationDto })
  async acceptInvitation(
    @Body(pipe) body: AcceptCaregiverInvitationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = this.user(req);
    return this.caregiver.acceptInvitation(user.id, body.token);
  }

  @Get('family')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'List the family caregivers and pending invitations' })
  async listForFamily(@Req() req: AuthenticatedRequest) {
    const user = this.user(req);
    return this.caregiver.listForFamily(user.familyId, user.id);
  }

  @Delete('access/:id')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'Revoke a caregiver access to a baby' })
  @ApiParam({ name: 'id', type: String })
  async revokeAccess(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = this.user(req);
    return this.caregiver.revokeAccess(user.familyId, user.id, id);
  }

  @Delete('invitations/:id')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'Revoke a pending caregiver invitation' })
  @ApiParam({ name: 'id', type: String })
  async revokeInvitation(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = this.user(req);
    return this.caregiver.revokeInvitation(user.familyId, user.id, id);
  }

  @Get('babies')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'List the babies the signed-in caregiver cares for' })
  async myBabies(@Req() req: AuthenticatedRequest) {
    const user = this.user(req);
    return this.caregiver.myBabies(user.id);
  }

  @Get('babies/:babyProfileId/logs')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'List routine entries of a baby the caregiver cares for' })
  @ApiParam({ name: 'babyProfileId', type: String })
  async getLogs(
    @Param('babyProfileId') babyProfileId: string,
    @Query() query: PageQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = this.user(req);
    return this.caregiver.getLogs(user.id, babyProfileId, query);
  }

  @Post('babies/:babyProfileId/logs')
  @ApiSessionAuth()
  @ApiOperation({ summary: 'Log a routine entry for a baby the caregiver cares for' })
  @ApiParam({ name: 'babyProfileId', type: String })
  @ApiBody({ type: CreateBabyLogDto })
  async createLog(
    @Param('babyProfileId') babyProfileId: string,
    @Body(pipe) body: CreateBabyLogDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = this.user(req);
    return this.caregiver.createLog(user.id, babyProfileId, body);
  }
}
