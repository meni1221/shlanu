import { describe, expect, it, vi } from 'vitest';
import { ErrorsService } from './errors.service';
import {
  normalizeRoutePath,
  sanitizeErrorName,
  serverErrorFingerprint,
  webErrorFingerprint,
} from './error-fingerprint';
import type { PrismaService } from '../../database/prisma.service';

const makeService = () => {
  const upsert = vi.fn().mockResolvedValue({});
  const findMany = vi.fn().mockResolvedValue([
    {
      day: new Date('2026-12-19T00:00:00Z'),
      source: 'api',
      fingerprint: 'TypeError:POST /api/v1/tasks',
      count: 3,
    },
  ]);
  const prisma = { errorDailyCount: { upsert, findMany } } as unknown as PrismaService;
  return { service: new ErrorsService(prisma), upsert };
};

describe('error fingerprints', () => {
  it('keeps only a class name, never a message', () => {
    expect(sanitizeErrorName('TypeError')).toBe('TypeError');
    expect(sanitizeErrorName('Error: user broke it')).toBe('Erroruserbrokeit');
    expect(sanitizeErrorName(undefined)).toBe('Error');
    expect(sanitizeErrorName('')).toBe('Error');
  });

  it('normalizes ids and query strings out of routes', () => {
    expect(normalizeRoutePath('/api/v1/tasks/clx1234567890abcdefghij?token=secret')).toBe(
      '/api/v1/tasks/:id'
    );
    expect(normalizeRoutePath('/api/v1/families/42/members')).toBe(
      '/api/v1/families/:id/members'
    );
    expect(normalizeRoutePath('/api/v1/calendar/google/sync/run')).toBe(
      '/api/v1/calendar/google/sync/run'
    );
  });

  it('builds server and web fingerprints from fixed vocabulary only', () => {
    expect(serverErrorFingerprint(new TypeError('boom'), 'POST', '/api/v1/tasks')).toBe(
      'TypeError:POST /api/v1/tasks'
    );
    expect(webErrorFingerprint('RangeError', 'page_baby')).toBe('RangeError:page_baby');
  });
});

describe('ErrorsService', () => {
  it('increments only the day, source and fingerprint counter', async () => {
    const { service, upsert } = makeService();

    await service.record('web', 'TypeError:page_tasks');

    expect(upsert).toHaveBeenCalledWith({
      where: {
        day_source_fingerprint: {
          day: expect.any(Date),
          source: 'web',
          fingerprint: 'TypeError:page_tasks',
        },
      },
      create: {
        day: expect.any(Date),
        source: 'web',
        fingerprint: 'TypeError:page_tasks',
        count: 1,
      },
      update: { count: { increment: 1 } },
    });
  });

  it('summarizes daily totals with plain dates', async () => {
    const { service } = makeService();

    await expect(service.summary()).resolves.toEqual({
      days: 30,
      rows: [
        {
          day: '2026-12-19',
          source: 'api',
          fingerprint: 'TypeError:POST /api/v1/tasks',
          count: 3,
        },
      ],
    });
  });
});
