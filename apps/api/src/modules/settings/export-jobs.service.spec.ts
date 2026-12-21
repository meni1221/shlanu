import { describe, expect, it } from 'vitest';
import { ExportJobsService, serializeExportJob } from './export-jobs.service';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('ExportJobsService', () => {
  it('runs a job to success and exposes a result link', async () => {
    const jobs = new ExportJobsService();
    const job = jobs.start('user-1', async () => ({
      workbook: Buffer.from('xlsx'),
      filename: 'shlanu-export.xlsx',
    }));
    expect(['pending','running']).toContain(job.status);
    await tick();
    const done = jobs.get(job.id, 'user-1');
    expect(done?.status).toBe('succeeded');
    expect(serializeExportJob(done!).links.result).toBe(`/api/v1/jobs/${job.id}/result`);
  });

  it('records failures and hides jobs from other owners', async () => {
    const jobs = new ExportJobsService();
    const job = jobs.start('user-1', async () => {
      throw new Error('boom');
    });
    await tick();
    expect(jobs.get(job.id, 'user-1')?.status).toBe('failed');
    expect(jobs.get(job.id, 'user-2')).toBeUndefined();
  });
});
