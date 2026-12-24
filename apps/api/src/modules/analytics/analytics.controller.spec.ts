import { ForbiddenException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsController } from './analytics.controller';
import type { AnalyticsService } from './analytics.service';

const makeController = () => {
  const analytics = {
    mcpStats: vi.fn().mockResolvedValue({ registeredUsers: 34 }),
    users: vi.fn().mockResolvedValue({ users: [{ displayName: 'First User' }] }),
  } as unknown as AnalyticsService;
  return { controller: new AnalyticsController(analytics), analytics };
};

describe('AnalyticsController operator routes', () => {
  afterEach(() => {
    delete process.env.DIGEST_SECRET;
  });

  it('rejects the names list without the secret', async () => {
    process.env.DIGEST_SECRET = 'operator-secret';
    const { controller } = makeController();

    await expect(controller.users()).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.users('wrong-secret')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns the names list with the secret', async () => {
    process.env.DIGEST_SECRET = 'operator-secret';
    const { controller } = makeController();

    await expect(controller.users('operator-secret')).resolves.toEqual({
      users: [{ displayName: 'First User' }],
    });
  });

  it('rejects aggregate stats without the secret', async () => {
    process.env.DIGEST_SECRET = 'operator-secret';
    const { controller } = makeController();

    await expect(controller.mcpStats()).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.mcpStats('operator-secret')).resolves.toEqual({
      registeredUsers: 34,
    });
  });
});
