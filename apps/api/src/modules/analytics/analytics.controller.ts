import { Body, Controller, ForbiddenException, Get, Headers, HttpCode, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiStandardErrors } from '../../api-docs';
import { isDigestRequestAuthorized } from '../digest/digest-secret';
import { AnalyticsService } from './analytics.service';
import { RecordEventDto } from './dto/record-event.dto';

@ApiTags('analytics')
@ApiStandardErrors()
@Controller('api/v1/analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Post('events')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Count one anonymous page view',
    description:
      'Increments today\u2019s counter for one allowlisted page name. No user, family, IP address, cookie or property is stored, so a count cannot be traced to a person. There is no third-party analytics service.',
  })
  async record(@Body() body: RecordEventDto): Promise<void> {
    await this.analytics.record(body.name);
  }

  @Get('summary')
  @ApiOperation({
    summary: 'Daily anonymous page-view totals',
    description:
      'Operator view of the last 30 days of counters. Guarded by the same shared secret as the scheduler routes.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: false,
    description: 'The shared secret from `DIGEST_SECRET`. Required only when the deployment sets it.',
  })
  async summary(@Headers('x-digest-secret') secret?: string) {
    if (!isDigestRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }

    return this.analytics.summary();
  }

  @Get('mcp-stats')
  @ApiOperation({
    summary: 'Aggregate user, family, activity and MCP connection counts',
    description:
      'Operator view with counts only: registered and new users, recent sessions, families and memberships, invitations, content volume, push and Google Calendar connections, MCP/OAuth connections, and users per coarse country (from the device timezone; unknown until an older account signs in again). No names, content or per-user data, and the country breakdown is never in the public stats. Guarded by the same shared secret as the scheduler routes.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: false,
    description: 'The shared secret from `DIGEST_SECRET`. Required only when the deployment sets it.',
  })
  async mcpStats(@Headers('x-digest-secret') secret?: string) {
    if (!isDigestRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }

    return this.analytics.mcpStats();
  }

  @Get('users')
  @ApiOperation({
    summary: 'Private operator list of registered user names',
    description:
      'Operator view guarded by the shared secret: display name, signup date, family count, active MCP token and Google Calendar connection flags only. No email addresses, ids or family content.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: false,
    description: 'The shared secret from `DIGEST_SECRET`. Required only when the deployment sets it.',
  })
  async users(@Headers('x-digest-secret') secret?: string) {
    if (!isDigestRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }

    return this.analytics.users();
  }
}
