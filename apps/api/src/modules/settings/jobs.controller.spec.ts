import { describe, expect, it } from 'vitest';
import { ExportJobsService } from './export-jobs.service';
import { JobsController } from './jobs.controller';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const setup = async (accept?: string) => {
  const jobs = new ExportJobsService();
  const job = jobs.start('user-1', async () => ({
    workbook: Buffer.from('xlsx-bytes'),
    filename: 'shlanu-export.xlsx',
  }));
  await tick();
  const controller = new JobsController(jobs);
  const res = {
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    json(body: unknown) {
      this.body = body;
    },
    end(body?: unknown) {
      this.body = body;
    },
  };
  const req = { user: { id: 'user-1' }, headers: { accept } };
  await controller.getJobResult(req as never, job.id, res as never);
  return { job, res };
};

describe('JobsController result content negotiation', () => {
  it('returns JSON metadata when the client asks for application/json', async () => {
    const { job, res } = await setup('application/json');
    expect(res.headers['Content-Type']).toBe('application/json');
    expect(res.body).toMatchObject({
      data: {
        id: job.id,
        status: 'succeeded',
        filename: 'shlanu-export.xlsx',
        sizeBytes: 10,
      },
    });
  });

  it('still downloads the workbook by default', async () => {
    const { res } = await setup(undefined);
    expect(res.headers['Content-Type']).toContain('spreadsheetml');
    expect(Buffer.isBuffer(res.body)).toBe(true);
  });
});
