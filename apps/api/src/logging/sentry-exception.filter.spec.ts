import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { SentryExceptionFilter } from './sentry-exception.filter';
import { captureServerError } from './sentry';
import { recordServerError } from './error-recorder';

vi.mock('./sentry', () => ({ captureServerError: vi.fn() }));
vi.mock('./error-recorder', () => ({ recordServerError: vi.fn() }));

const buildFilter = () => {
  const adapter = {
    isHeadersSent: vi.fn(() => false),
    reply: vi.fn(),
    end: vi.fn(),
  };
  const host = {
    getArgByIndex: vi.fn(() => ({})),
    switchToHttp: vi.fn(() => ({
      getRequest: vi.fn(() => ({ method: 'POST', url: '/api/v1/tasks' })),
    })),
  } as unknown as ArgumentsHost;
  // The adapter is Nest's HTTP adapter in production; here only the three
  // methods BaseExceptionFilter calls are needed.
  const filter = new SentryExceptionFilter(adapter as never);
  return { adapter, host, filter };
};

describe('SentryExceptionFilter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not report expected client errors, and answers as before', () => {
    const { adapter, host, filter } = buildFilter();

    filter.catch(new BadRequestException('nope'), host);

    expect(captureServerError).not.toHaveBeenCalled();
    expect(recordServerError).not.toHaveBeenCalled();
    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ statusCode: 400 }),
      400
    );
  });

  it('reports unexpected failures, and still answers 500 as before', () => {
    const { adapter, host, filter } = buildFilter();
    const error = new Error('database exploded');

    filter.catch(error, host);

    expect(captureServerError).toHaveBeenCalledWith(error);
    expect(recordServerError).toHaveBeenCalledWith(error, 'POST', '/api/v1/tasks');
    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ statusCode: 500 }),
      500
    );
  });
});
