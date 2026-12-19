import { Body, Controller, ForbiddenException, Get, Headers, HttpCode, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiStandardErrors } from '../../api-docs';
import { isSchedulerRequestAuthorized } from '../digest/digest-secret';
import { ErrorsService } from './errors.service';
import { webErrorFingerprint } from './error-fingerprint';
import { ReportErrorDto } from './dto/report-error.dto';

@ApiTags('errors')
@ApiStandardErrors()
@Controller('api/v1/errors')
export class ErrorsController {
  constructor(private readonly errors: ErrorsService) {}

  @Post('report')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Count one anonymous browser error',
    description:
      'Increments today\u2019s counter for one error class name on one allowlisted page. No message, stack, user, family, IP address or cookie is stored, so a count cannot be traced to a person. There is no third-party error service.',
  })
  async report(@Body() body: ReportErrorDto): Promise<void> {
    await this.errors.record('web', webErrorFingerprint(body.name, body.page));
  }

  @Get('summary')
  @ApiOperation({
    summary: 'Daily anonymous error totals',
    description:
      'Operator view of the last 30 days of error counters, server and browser. Guarded by the shared scheduler secret, and closed until that secret is set.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: true,
    description: 'The shared secret from `DIGEST_SECRET`. The route is closed without it.',
  })
  async summary(@Headers('x-digest-secret') secret?: string) {
    if (!isSchedulerRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }

    return this.errors.summary();
  }
}
