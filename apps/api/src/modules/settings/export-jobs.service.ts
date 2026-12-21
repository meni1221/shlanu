import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export type ExportJobStatus = 'pending' | 'running' | 'succeeded' | 'failed';

export interface ExportJob {
  id: string;
  type: 'account-export';
  status: ExportJobStatus;
  ownerId: string;
  createdAt: Date;
  expiresAt: Date;
  error?: string;
  result?: Buffer;
  filename?: string;
}

/** Jobs (and their in-memory workbook) live fifteen minutes. */
export const EXPORT_JOB_TTL_MS = 15 * 60 * 1000;

/**
 * Async account-export jobs: building the workbook reads every family
 * table, so clients may start it as a job (202 + Location), poll the
 * status, and download the result when it succeeds. Jobs are owner-only,
 * expire after fifteen minutes, and live in memory — the API is a single
 * instance, and an export is reproducible on demand, so a restart simply
 * means starting a new job. The synchronous GET /settings/export stays.
 */
@Injectable()
export class ExportJobsService {
  private readonly jobs = new Map<string, ExportJob>();

  start(ownerId: string, run: () => Promise<{ workbook: Buffer; filename: string }>): ExportJob {
    this.prune();
    const now = new Date();
    const job: ExportJob = {
      id: randomUUID(),
      type: 'account-export',
      status: 'pending',
      ownerId,
      createdAt: now,
      expiresAt: new Date(now.getTime() + EXPORT_JOB_TTL_MS),
    };
    this.jobs.set(job.id, job);
    void (async () => {
      job.status = 'running';
      try {
        const { workbook, filename } = await run();
        job.result = workbook;
        job.filename = filename;
        job.status = 'succeeded';
      } catch (error) {
        job.status = 'failed';
        job.error = error instanceof Error ? error.message : 'Export failed';
      }
    })();
    return job;
  }

  /** The job, only for its owner; expired jobs read as missing. */
  get(id: string, ownerId: string): ExportJob | undefined {
    this.prune();
    const job = this.jobs.get(id);
    return job && job.ownerId === ownerId ? job : undefined;
  }

  private prune(): void {
    const now = Date.now();
    for (const [id, job] of this.jobs) {
      if (job.expiresAt.getTime() <= now) this.jobs.delete(id);
    }
  }
}

export const serializeExportJob = (job: ExportJob) => ({
  id: job.id,
  type: job.type,
  status: job.status,
  createdAt: job.createdAt.toISOString(),
  expiresAt: job.expiresAt.toISOString(),
  ...(job.error ? { error: job.error } : {}),
  links: {
    self: `/api/v1/jobs/${job.id}`,
    ...(job.status === 'succeeded' ? { result: `/api/v1/jobs/${job.id}/result` } : {}),
  },
});
