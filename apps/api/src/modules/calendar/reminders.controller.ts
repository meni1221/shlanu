import { Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiStandardErrors } from '../../api-docs';
import { isDigestRequestAuthorized } from '../digest/digest-secret';
import { RemindersService } from './reminders.service';

@ApiTags('calendar')
@ApiStandardErrors()
@Controller('api/v1/calendar/reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Post('run')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Send event reminders that fell due',
    description:
      'Called by a scheduler, not by a browser: the Cloudflare Worker cron ticks every five minutes and the API sends an in-app notification (and Web Push, per each member\u2019s switch) for every event whose reminder moment arrived. Each reminder is stamped as sent before notifying, so repeated runs never duplicate it. Answers how many reminders went out.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: false,
    description:
      'The shared secret from `DIGEST_SECRET`. Required only when the deployment sets it.',
  })
  async run(@Headers('x-digest-secret') secret?: string) {
    if (!isDigestRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }

    return this.reminders.run();
  }
}
