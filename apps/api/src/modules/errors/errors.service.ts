import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { analyticsDay } from '../analytics/analytics.service';

export type ErrorSource = 'api' | 'web';

/**
 * First-party error monitoring: daily counts per error fingerprint, on our
 * own server, with no third-party service and no account to create. A row
 * says only "this kind of failure happened N times on this day" — see
 * error-fingerprint.ts for what a fingerprint may contain. Sentry stays
 * available on top when its DSNs are configured (docs/OBSERVABILITY.md).
 */
@Injectable()
export class ErrorsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Adds one to today's counter for this fingerprint. Nothing else is kept. */
  async record(source: ErrorSource, fingerprint: string): Promise<void> {
    const day = analyticsDay(new Date());
    await this.prisma.errorDailyCount.upsert({
      where: { day_source_fingerprint: { day, source, fingerprint } },
      create: { day, source, fingerprint, count: 1 },
      update: { count: { increment: 1 } },
    });
  }

  /** Daily totals per fingerprint for the last `days` days, newest first. */
  async summary(days = 30) {
    const since = analyticsDay(new Date(Date.now() - (days - 1) * 86_400_000));
    const rows = await this.prisma.errorDailyCount.findMany({
      where: { day: { gte: since } },
      orderBy: [{ day: 'desc' }, { count: 'desc' }, { fingerprint: 'asc' }],
    });

    return {
      days,
      rows: rows.map((row) => ({
        day: row.day.toISOString().slice(0, 10),
        source: row.source,
        fingerprint: row.fingerprint,
        count: row.count,
      })),
    };
  }
}
