import {
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiPlain, ApiSessionAuth, ApiStandardErrors, DigestPreviewDto, DigestRunDto } from '../../api-docs';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { PrismaService } from '../../database/prisma.service';
import { DigestService } from './digest.service';
import { isDigestRequestAuthorized } from './digest-secret';

@ApiTags('digest')
@ApiStandardErrors()
@Controller('api/v1/digest')
export class DigestController {
  constructor(
    private readonly digest: DigestService,
    private readonly prisma: PrismaService
  ) {}

  @Post('run')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Send the morning digest to everyone whose local morning it is',
    description:
      'Called by a scheduler, not by a browser. Iterates the families, and for each member whose local clock is at the configured digest hour (default 07:00), sends the summary and stores it as a notification. At most one digest per person per local day; a day with nothing on it sends nothing. Answers how many were sent and why the rest were skipped.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: false,
    description:
      'The shared secret from `DIGEST_SECRET`. Required only when the deployment sets it.',
  })
  @ApiPlain(DigestRunDto, 'What the run did, per outcome.')
  async run(@Headers('x-digest-secret') secret?: string) {
    if (!isDigestRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }

    return this.digest.run();
  }

  @Get('preview')
  @ApiSessionAuth()
  @ApiOperation({
    summary: 'The digest the current user would receive right now',
    description:
      'Builds the same message the morning run would send, without sending it or waiting for the morning — what the settings screen shows as an example. `data` is `null` when there is nothing to report today, or when the caller is not in a family.',
  })
  @ApiPlain(DigestPreviewDto, 'The message, or `null` when today is empty.')
  async preview(@Req() req: AuthenticatedRequest) {
    const user = req.user;

    if (!user) {
      throw new UnauthorizedException('נדרשת התחברות');
    }

    const membership = await this.prisma.familyMembership.findFirst({
      where: { userId: user.id },
      select: { familyId: true },
      orderBy: { joinedAt: 'asc' },
    });

    if (!membership) {
      return { data: null };
    }

    return { data: await this.digest.preview(user.id, membership.familyId) };
  }
}
