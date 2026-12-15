import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { PushService } from './push.service';
import { SubscribeDto, UnsubscribeDto } from './dto';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiPlain,
  ApiSessionAuth,
  ApiStandardErrors,
  PushActionResultDto,
  PushConfigDto,
} from '../../api-docs';

@ApiTags('push')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/push')
export class PushController {
  constructor(private readonly pushService: PushService) {}

  @Get('config')
  @ApiOperation({
    summary: 'Push availability',
    description:
      'The public VAPID key the browser subscribes with, or `enabled: false` when this server has no keys.',
  })
  @ApiPlain(PushConfigDto)
  getConfig(@Req() req: AuthenticatedRequest) {
    // The key is public by nature, but the route still belongs to a signed-in
    // screen: answering anonymously would make the documented 401 a lie.
    if (!req.user) throw new UnauthorizedException('נדרשת התחברות');

    return this.pushService.getConfig();
  }

  @Post('subscribe')
  @ApiOperation({
    summary: 'Register this device for push notifications',
    description:
      'Idempotent: the same device (same endpoint) updates its row instead of creating a second subscription.',
  })
  @ApiBody({ type: SubscribeDto })
  @ApiPlain(PushActionResultDto, 'The device is stored and will receive pushes.')
  @ApiResponse({
    status: StatusCodes.BAD_REQUEST,
    description: 'The endpoint is not an https URL, or a key is missing.',
  })
  // Upsert: repeating the call must not create a second resource.
  @HttpCode(StatusCodes.OK)
  async subscribe(@Body() body: SubscribeDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');

    return this.pushService.subscribe(user.id, body, req.headers['user-agent']);
  }

  @Delete('subscribe')
  @ApiOperation({ summary: 'Forget this device' })
  @ApiBody({ type: UnsubscribeDto })
  @ApiPlain(PushActionResultDto, 'The device will not receive pushes any more.')
  async unsubscribe(@Body() body: UnsubscribeDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');

    return this.pushService.unsubscribe(user.id, body.endpoint);
  }

  @Post('test')
  @ApiOperation({
    summary: 'Send a test notification to my devices',
    description:
      'Answers `success: true` even when the person has no devices — the point is to show what push looks like.',
  })
  @ApiPlain(PushActionResultDto, 'The test was queued for every registered device.')
  @ApiResponse({
    status: StatusCodes.SERVICE_UNAVAILABLE,
    description: 'This server has no VAPID keys, so push is off.',
  })
  @HttpCode(StatusCodes.OK)
  async test(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');

    await this.pushService.sendToUser(user.id, {
      title: 'שלנו — התראת בדיקה',
      body: 'אם אתם רואים את זה בטלפון, ההתראות מוגדרות נכון.',
      url: '/app/notifications',
      tag: 'shlanu-test',
    });

    return { success: true as const };
  }
}
