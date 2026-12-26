import {
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { StatusCodes } from 'http-status-codes';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { ApiSessionAuth, ApiStandardErrors } from '../../api-docs';
import { ExportJobsService, serializeExportJob } from './export-jobs.service';

/**
 * Async job status/result for jobs started elsewhere (today: account
 * export). Owner-only; an expired or foreign job reads as 404.
 */
@ApiTags('jobs')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/jobs')
export class JobsController {
  constructor(private readonly exportJobs: ExportJobsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Poll an async job: pending, running, succeeded or failed' })
  async getJob(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    const job = this.exportJobs.get(id, user.id);
    if (!job) throw new NotFoundException('המשימה לא נמצאה או שפג תוקפה');
    return { data: serializeExportJob(job) };
  }

  @Get(':id/result')
  @ApiOperation({ summary: 'Download a succeeded job result' })
  @ApiProduces('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/json')
  @ApiResponse({
    status: StatusCodes.OK,
    description:
      'The export workbook (.xlsx), or JSON result metadata when the client sends Accept: application/json.',
  })
  @ApiResponse({ status: StatusCodes.CONFLICT, description: 'The job has not succeeded yet.' })
  async getJobResult(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    const job = this.exportJobs.get(id, user.id);
    if (!job) throw new NotFoundException('המשימה לא נמצאה או שפג תוקפה');
    if (job.status !== 'succeeded' || !job.result) {
      throw new ConflictException(`המשימה עדיין לא הסתיימה (${job.status})`);
    }
    const accept = req.headers.accept ?? '';
    if (accept.includes('application/json') && !accept.includes('spreadsheetml')) {
      res.setHeader('Content-Type', 'application/json');
      res.json({
        data: {
          ...serializeExportJob(job),
          filename: job.filename ?? 'shlanu-export.xlsx',
          contentType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          sizeBytes: job.result.length,
        },
      });
      return;
    }
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${job.filename ?? 'shlanu-export.xlsx'}"`);
    res.setHeader('Content-Length', String(job.result.length));
    res.end(job.result);
  }
}
