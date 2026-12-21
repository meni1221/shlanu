import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiParam, ApiResponse } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { FamiliesService } from './families.service';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiCreatedData,
  ApiData,
  ApiNotFound,
  ApiPlain,
  ApiRawList,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  AcceptInvitationResultDto,
  CurrentFamilyDto,
  FamilyDto,
  FamilyInvitationDto,
  FamilyMemberDto,
  FamilySummaryDto,
  InvitationCreatedDto,
  InvitationPreviewDto,
} from '../../api-docs';
import {
  AddCategoryDto,
  CreateFamilyDto,
  CreateInvitationDto,
  AcceptInvitationDto,
  UpdateFamilyDto,
  UpdateMemberRoleDto,
} from './dto';

@ApiTags('families')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/families')
export class FamiliesController {
  constructor(private readonly familiesService: FamiliesService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user families' })
  @ApiRawList(FamilySummaryDto)
  async getFamilies(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.getUserFamilies(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new family' })
  @ApiBody({ type: CreateFamilyDto })
  @ApiCreatedData(FamilyDto)
  async createFamily(@Body() body: CreateFamilyDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.createFamily(user.id, body.name);
  }

  @Get('current')
  @ApiOperation({ summary: 'Get the current family' })
  @ApiData(CurrentFamilyDto)
  async getCurrentFamily(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.getCurrentFamily(user.familyId);
  }

  @Patch('current')
  @ApiOperation({ summary: 'Edit the current family (owner only)' })
  @ApiBody({ type: UpdateFamilyDto })
  @ApiData(CurrentFamilyDto)
  @ApiResponse({
    status: StatusCodes.FORBIDDEN,
    description: 'Only the family owner can edit the family.',
  })
  async updateCurrentFamily(
    @Body() body: UpdateFamilyDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    if (!user.familyId) throw new NotFoundException('משפחה לא נמצאה');
    return this.familiesService.updateCurrentFamily(user.familyId, user.id, body);
  }

  @Get('categories')
  @ApiOperation({ summary: 'List the custom categories of the current family' })
  async getCustomCategories(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.getCustomCategories(user.familyId);
  }

  @Post('categories')
  @ApiOperation({ summary: 'Add a custom category to the current family' })
  @ApiBody({ type: AddCategoryDto })
  @ApiResponse({ status: StatusCodes.CREATED, description: 'The family’s custom categories, including the new one.' })
  async addCustomCategory(@Body() body: AddCategoryDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.addCustomCategory(user.familyId, body.kind, body.name);
  }

  @Get('members')
  @ApiOperation({ summary: 'List the members of the current family' })
  @ApiRawList(FamilyMemberDto)
  async getMembers(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.getMembers(user.familyId, user.id);
  }

  @Patch('members/:userId/role')
  @ApiOperation({ summary: 'Change a family member’s role (owner only)' })
  @ApiParam({ name: 'userId', type: String })
  @ApiBody({ type: UpdateMemberRoleDto })
  @ApiData(FamilyMemberDto)
  @ApiResponse({
    status: StatusCodes.FORBIDDEN,
    description: 'Only the family owner can change member roles.',
  })
  @ApiResponse({
    status: StatusCodes.CONFLICT,
    description: 'The last owner of the family cannot be demoted to member.',
  })
  @ApiNotFound('family member')
  async updateMemberRole(
    @Param('userId') userId: string,
    @Body() body: UpdateMemberRoleDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    if (!user.familyId) throw new NotFoundException('משפחה לא נמצאה');
    return this.familiesService.updateMemberRole(user.familyId, user.id, userId, body);
  }

  @Delete('members/:userId')
  @ApiOperation({ summary: 'Remove a member from the current family (owner only)' })
  @ApiParam({ name: 'userId', type: String })
  @ApiSuccess('The member was removed and their access to the family revoked.')
  @ApiResponse({
    status: StatusCodes.FORBIDDEN,
    description: 'Only the family owner can remove members.',
  })
  @ApiResponse({
    status: StatusCodes.CONFLICT,
    description: 'The last owner of the family cannot be removed.',
  })
  @ApiNotFound('family member')
  async removeMember(@Param('userId') userId: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    if (!user.familyId) throw new NotFoundException('משפחה לא נמצאה');
    return this.familiesService.removeMember(user.familyId, user.id, userId);
  }

  @Post('leave')
  @HttpCode(StatusCodes.OK)
  @ApiOperation({ summary: 'Leave the current family' })
  @ApiSuccess('The membership was deleted and access to the family revoked.')
  @ApiResponse({
    status: StatusCodes.CONFLICT,
    description: 'The last owner cannot leave; promote another owner first.',
  })
  @ApiNotFound('family member')
  async leaveFamily(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    if (!user.familyId) throw new NotFoundException('משפחה לא נמצאה');
    return this.familiesService.leaveFamily(user.familyId, user.id);
  }

  @Get('invitations/preview')
  @ApiOperation({
    summary: 'Look up an invitation link before signing in',
    security: [],
    description:
      'Public: the invitation page needs the family name and the invited address before the person has a session. No member data and no token hash is returned.',
  })
  @ApiData(InvitationPreviewDto)
  @ApiNotFound('invitation')
  async previewInvitation(@Query('token') token: string) {
    return this.familiesService.previewInvitation(token);
  }

  @Get('invitations')
  @ApiOperation({ summary: 'List invitations for the current family' })
  @ApiRawList(FamilyInvitationDto)
  async getInvitations(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.getInvitations(user.familyId);
  }

  @Post('invitations')
  @ApiOperation({ summary: 'Invite someone to the current family' })
  @ApiBody({ type: CreateInvitationDto })
  @ApiCreatedData(InvitationCreatedDto)
  @ApiResponse({
    status: StatusCodes.FORBIDDEN,
    description: 'Only the family owner can invite.',
  })
  @ApiResponse({
    status: StatusCodes.CONFLICT,
    description: 'That address is already a member, or already has a pending invitation.',
  })
  async createInvitation(@Body() body: CreateInvitationDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.createInvitation(user.familyId, user.id, body);
  }

  @Post('invitations/qr')
  @ApiOperation({
    summary: 'Create a scan-to-join QR invitation (owner only)',
    description:
      'No email address: whoever scans the code may join as MEMBER with any address. Single use, expires in 15 minutes, and creating a new code revokes the previous one.',
  })
  @ApiCreatedData(InvitationCreatedDto)
  @ApiResponse({
    status: StatusCodes.FORBIDDEN,
    description: 'Only the family owner can invite.',
  })
  async createQrInvitation(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.createQrInvitation(user.familyId, user.id);
  }

  @Delete('invitations/:id')
  @ApiOperation({ summary: 'Revoke a pending invitation' })
  @ApiParam({ name: 'id', type: String })
  @ApiSuccess('The invitation was revoked.')
  @ApiResponse({
    status: StatusCodes.FORBIDDEN,
    description: 'Only the family owner can revoke an invitation.',
  })
  @ApiNotFound('pending invitation')
  async revokeInvitation(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.familiesService.revokeInvitation(user.familyId, user.id, id);
  }

  @Post('invitations/accept')
  @ApiOperation({ summary: 'Accept a family invitation' })
  @ApiBody({ type: AcceptInvitationDto })
  @ApiPlain(AcceptInvitationResultDto, 'The membership was created and the session switched to that family.')
  @ApiResponse({
    status: StatusCodes.NOT_FOUND,
    description: 'The invitation is unknown, revoked, already used, or expired.',
  })
  @ApiResponse({
    status: StatusCodes.FORBIDDEN,
    description: 'The invitation was sent to a different email address.',
  })
  async acceptInvitation(@Body() body: AcceptInvitationDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    const sessionToken = req.cookies?.session;
    return this.familiesService.acceptInvitation(user.id, body.token, sessionToken);
  }
}
