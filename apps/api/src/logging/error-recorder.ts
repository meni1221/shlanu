import type { PrismaService } from '../database/prisma.service';
import { analyticsDay } from '../modules/analytics/analytics.service';
import { serverErrorFingerprint } from '../modules/errors/error-fingerprint';

/**
 * Counts unexpected server failures in our own database, so error
 * monitoring works with no third-party account. The exception filter is
 * built by hand in app.setup.ts (like the session store), so it receives
 * the database client once, here, instead of through dependency injection.
 *
 * Only the fingerprint is stored — error class, method, normalized route —
 * never a message, stack, user or IP address. Recording is fire-and-forget:
 * a broken counter must never break the error response itself.
 */

let prisma: PrismaService | null = null;

export const bindErrorRecorder = (client: PrismaService): void => {
  prisma = client;
};

export const recordServerError = (
  exception: unknown,
  method: string,
  rawPath: string
): void => {
  if (!prisma) return;
  const day = analyticsDay(new Date());
  const fingerprint = serverErrorFingerprint(exception, method, rawPath);
  void prisma.errorDailyCount
    .upsert({
      where: { day_source_fingerprint: { day, source: 'api', fingerprint } },
      create: { day, source: 'api', fingerprint, count: 1 },
      update: { count: { increment: 1 } },
    })
    .catch(() => undefined);
};
