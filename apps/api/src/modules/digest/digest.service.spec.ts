import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { MailService } from '../../mail/mail.service';
import type { NotificationsService } from '../notifications/notifications.service';
import { DAILY_DIGEST_TYPE, DigestService } from './digest.service';

const NOW = new Date('2026-12-16T05:00:00Z'); // 07:00 in Jerusalem

const membership = (overrides: Record<string, unknown> = {}) => ({
  familyId: 'fam1',
  user: {
    id: 'user1',
    email: 'sarah@example.com',
    displayName: 'שרה כהן',
    timezone: 'Asia/Jerusalem',
    notificationPreferences: { dailyDigest: true },
    ...(overrides.user as object),
  },
  family: { timezone: 'Asia/Jerusalem', ...(overrides.family as object) },
});

const task = (title: string) => ({ title, dueAt: NOW });

interface Stubs {
  memberships?: unknown[];
  alreadySent?: number;
  tasks?: { title: string; dueAt: Date | null }[];
  overdue?: number;
  events?: { title: string; startsAt: Date; isAllDay: boolean }[];
  baby?: boolean;
  lastFeedingAt?: Date | null;
  create?: () => Promise<unknown>;
  mailConfigured?: boolean;
  sendMail?: () => Promise<boolean>;
}

/** The three arguments `NotificationsService.create` is expected to receive. */
type CreateArgs = [
  familyId: string,
  userId: string,
  input: { type: string; title: string; message: string },
];

const buildService = (stubs: Stubs = {}) => {
  // Typed rather than inferred, so `mock.calls` keeps the arguments instead of
  // collapsing to an empty tuple and forcing a cast at every assertion.
  const create = vi.fn<(...args: CreateArgs) => Promise<unknown>>(
    stubs.create ?? (async () => ({ data: {} }))
  );

  const prisma = {
    familyMembership: {
      findMany: vi.fn(async () => stubs.memberships ?? [membership()]),
    },
    notification: {
      count: vi.fn(async () => stubs.alreadySent ?? 0),
    },
    task: {
      findMany: vi.fn(async () => stubs.tasks ?? []),
      count: vi.fn(async () => stubs.overdue ?? 0),
    },
    calendarEvent: {
      findMany: vi.fn(async () => stubs.events ?? []),
    },
    babyProfile: {
      findFirst: vi.fn(async () => (stubs.baby ? { id: 'baby1' } : null)),
    },
    babyLog: {
      findFirst: vi.fn(async () =>
        stubs.lastFeedingAt === undefined || stubs.lastFeedingAt === null
          ? null
          : { occurredAt: stubs.lastFeedingAt }
      ),
    },
  } as unknown as PrismaService;

  const send = vi.fn<(...args: [string, unknown]) => Promise<boolean>>(
    stubs.sendMail ?? (async () => true)
  );
  const mail = {
    isConfigured: stubs.mailConfigured ?? true,
    send,
  } as unknown as MailService;

  const service = new DigestService(
    prisma,
    {
      create,
    } as unknown as NotificationsService,
    mail
  );

  return { service, create, prisma, send };
};

afterEach(() => {
  delete process.env.DIGEST_HOUR;
  delete process.env.DIGEST_SECRET;
});

describe('DigestService.run', () => {
  it('leaves everyone alone outside their own morning hour', async () => {
    const { service, create } = buildService();

    const stats = await service.run(new Date('2026-12-16T12:00:00Z')); // 14:00 local

    expect(stats.skipped.outsideHour).toBe(1);
    expect(stats.sent).toBe(0);
    expect(create).not.toHaveBeenCalled();
  });

  it('respects the switch the person turned off', async () => {
    const { service, create } = buildService({
      memberships: [membership({ user: { notificationPreferences: { dailyDigest: false } } })],
    });

    const stats = await service.run(NOW);

    expect(stats.skipped.disabled).toBe(1);
    expect(create).not.toHaveBeenCalled();
  });

  it('never sends a second digest on the same local day', async () => {
    const { service, create } = buildService({
      alreadySent: 1,
      tasks: [task('לקנות חלב')],
    });

    const stats = await service.run(NOW);

    expect(stats.skipped.alreadySent).toBe(1);
    expect(create).not.toHaveBeenCalled();
  });

  it('sends one message with today in it', async () => {
    const { service, create } = buildService({
      tasks: [task('לקנות חלב'), task('לשלם ארנונה')],
      overdue: 1,
      events: [
        { title: 'רופא שיניים', startsAt: new Date('2026-12-16T15:30:00Z'), isAllDay: false },
      ],
    });

    const stats = await service.run(NOW);

    expect(stats.sent).toBe(1);
    expect(create).toHaveBeenCalledTimes(1);

    const [, userId, input] = create.mock.calls[0];
    expect(userId).toBe('user1');
    expect(input).toEqual({
      type: DAILY_DIGEST_TYPE,
      title: 'בוקר טוב, שרה',
      message: '2 משימות להיום · אחת באיחור · ב-17:30: רופא שיניים',
    });
  });

  it('does not wake someone whose day is empty', async () => {
    const { service, create } = buildService();

    const stats = await service.run(NOW);

    expect(stats.skipped.nothingToday).toBe(1);
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the run going when one family fails', async () => {
    const { service } = buildService({
      memberships: [
        membership(),
        membership({ user: { id: 'user2' }, family: {} }),
      ],
      tasks: [task('לקנות חלב')],
      create: async () => {
        throw new Error('push exploded');
      },
    });

    const stats = await service.run(NOW);

    expect(stats.failed).toBe(2);
    expect(stats.sent).toBe(0);
  });

  it('reads the hour from the environment', async () => {
    process.env.DIGEST_HOUR = '9';
    const { service } = buildService({ tasks: [task('לקנות חלב')] });

    const stats = await service.run(NOW); // 07:00 local

    expect(stats.hour).toBe(9);
    expect(stats.skipped.outsideHour).toBe(1);
  });

  it('mentions the last feeding when the family tracks a baby', async () => {
    const { service, create } = buildService({
      baby: true,
      lastFeedingAt: new Date(NOW.getTime() - 3 * 60 * 60 * 1000),
    });

    await service.run(NOW);

    const [, , input] = create.mock.calls[0];
    expect(input.message).toBe('האכלה אחרונה לפני 3 שעות');
  });

  it('does not email anyone unless they turned the email switch on', async () => {
    const { service, send } = buildService({
      tasks: [task('לקנות חלב')],
    });

    const stats = await service.run(NOW);

    expect(stats.sent).toBe(1);
    expect(stats.emailed).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('emails only the trimmed digest when the switch is on', async () => {
    const { service, send } = buildService({
      memberships: [
        membership({
          user: { notificationPreferences: { dailyDigest: true, email: true } },
        }),
      ],
      tasks: [task('לקנות חלב')],
      overdue: 1,
      events: [
        { title: 'רופא שיניים', startsAt: new Date('2026-12-16T15:30:00Z'), isAllDay: false },
      ],
    });

    const stats = await service.run(NOW);

    expect(stats.sent).toBe(1);
    expect(stats.emailed).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);

    const [to, message] = send.mock.calls[0];
    expect(to).toBe('sarah@example.com');
    const mail = message as { subject: string; text: string; html: string };
    expect(mail.subject).toContain('בוקר טוב, שרה');
    expect(mail.text).toContain('לקנות חלב');
    expect(mail.text).toContain('רופא שיניים');
    expect(mail.html).toContain('לקנות חלב');
  });

  it('does not try to email when the server has no mail configured', async () => {
    const { service, send } = buildService({
      memberships: [
        membership({
          user: { notificationPreferences: { dailyDigest: true, email: true } },
        }),
      ],
      tasks: [task('לקנות חלב')],
      mailConfigured: false,
    });

    const stats = await service.run(NOW);

    expect(stats.sent).toBe(1);
    expect(stats.emailed).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the digest when the email fails, and sends no email on an empty day', async () => {
    const { service, send } = buildService({
      memberships: [
        membership({
          user: { notificationPreferences: { dailyDigest: true, email: true } },
        }),
      ],
      tasks: [task('לקנות חלב')],
      sendMail: async () => false,
    });

    const failed = await service.run(NOW);
    expect(failed.sent).toBe(1);
    expect(failed.emailed).toBe(0);

    const empty = buildService({
      memberships: [
        membership({
          user: { notificationPreferences: { dailyDigest: true, email: true } },
        }),
      ],
    });

    const stats = await empty.service.run(NOW);
    expect(stats.skipped.nothingToday).toBe(1);
    expect(stats.emailed).toBe(0);
    expect(empty.send).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
