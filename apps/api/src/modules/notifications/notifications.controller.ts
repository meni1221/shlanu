import { Controller, Get, Post, Patch, Param, Query, Req, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiData,
  ApiList,
  ApiNotFound,
  ApiPagination,
  ApiPlain,
  ApiSessionAuth,
  ApiStandardErrors,
  MarkAllReadDto,
  NotificationDto,
  UnreadCountDto,
} from '../../api-docs';
import { PageQueryDto } from '../../pagination/pagination';

@ApiTags('notifications')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications' })
  @ApiPagination()
  @ApiList(NotificationDto)
  async getNotifications(@Query() query: PageQueryDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.notificationsService.getNotifications(user.familyId, user.id, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count' })
  @ApiPlain(UnreadCountDto)
  async getUnreadCount(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.notificationsService.getUnreadCount(user.familyId, user.id);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiPlain(MarkAllReadDto, 'How many notifications changed.')
  async markAllAsRead(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.notificationsService.markAllAsRead(user.familyId, user.id);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiParam({ name: 'id', type: String })
  @ApiData(NotificationDto)
  @ApiNotFound('notification')
  async markAsRead(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.notificationsService.markAsRead(user.familyId, user.id, id);
  }
}
