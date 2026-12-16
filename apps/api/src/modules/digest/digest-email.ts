import { escapeHtml, type MailMessage } from '../../mail/messages';
import {
  formatHoursAgo,
  formatTime,
  type DigestInput,
  type DigestMessage,
} from './digest-summary';

const HOUR_MS = 60 * 60 * 1000;

/**
 * The daily digest as an email.
 *
 * Deliberately the same trimmed content as the push/in-app digest and nothing
 * more: only this person's tasks (or unassigned ones), today's events and the
 * last feeding when the family tracks a baby. There is no per-action email for
 * other people's activity, and a day with nothing on it sends no email at all.
 *
 * HTML is escaped because task and event titles are typed by people, while the
 * plain-text version keeps the same sections for clients that block HTML.
 */
export const buildDigestEmail = (
  input: DigestInput,
  digest: DigestMessage,
  appUrl: string
): MailMessage => {
  const { now, timeZone, tasks, overdueCount, events, baby } = input;
  const base = appUrl.replace(/\/+$/, '');
  const link = `${base}/app`;

  const taskLines = tasks.map((task) => `• ${task.title}`);
  const eventLines = events.map((event) => {
    const when = event.isAllDay ? 'כל היום' : `ב-${formatTime(event.startsAt, timeZone)}`;
    return `• ${when}: ${event.title}`;
  });

  const feedingAgeMs = baby?.lastFeedingAt
    ? now.getTime() - baby.lastFeedingAt.getTime()
    : Number.POSITIVE_INFINITY;
  const feedingLine =
    baby?.lastFeedingAt && feedingAgeMs <= 24 * HOUR_MS
      ? `האכלה אחרונה לפני ${formatHoursAgo(now, baby.lastFeedingAt)}`
      : '';

  const textSections: string[] = [digest.title, '', digest.message];

  if (taskLines.length > 0) {
    textSections.push('', 'משימות להיום:', ...taskLines);
  }
  if (overdueCount > 0) {
    textSections.push(
      '',
      overdueCount === 1 ? 'משימה אחת באיחור' : `${overdueCount} משימות באיחור`
    );
  }
  if (eventLines.length > 0) {
    textSections.push('', 'אירועים היום:', ...eventLines);
  }
  if (feedingLine) {
    textSections.push('', feedingLine);
  }
  textSections.push(
    '',
    `לפתיחת האפליקציה: ${link}`,
    'מיילים נשלחים רק אם הפעלתם את ״סיכום יומי באימייל״ בהגדרות.'
  );

  const htmlTasks =
    taskLines.length > 0
      ? `<h2 style="font-size: 15px; margin: 22px 0 8px;">משימות להיום</h2>
        <ul style="margin: 0; padding-inline-start: 20px;">
          ${tasks.map((task) => `<li>${escapeHtml(task.title)}</li>`).join('\n          ')}
        </ul>`
      : '';

  const htmlOverdue =
    overdueCount > 0
      ? `<p style="margin: 12px 0 0; color: #b45309;">
          ${overdueCount === 1 ? 'משימה אחת באיחור' : `${overdueCount} משימות באיחור`}
        </p>`
      : '';

  const htmlEvents =
    eventLines.length > 0
      ? `<h2 style="font-size: 15px; margin: 22px 0 8px;">אירועים היום</h2>
        <ul style="margin: 0; padding-inline-start: 20px;">
          ${events
            .map((event) => {
              const when = event.isAllDay
                ? 'כל היום'
                : `ב-${formatTime(event.startsAt, timeZone)}`;
              return `<li>${escapeHtml(when)}: ${escapeHtml(event.title)}</li>`;
            })
            .join('\n          ')}
        </ul>`
      : '';

  const htmlFeeding = feedingLine
    ? `<p style="margin: 18px 0 0; color: #6b7269;">${escapeHtml(feedingLine)}</p>`
    : '';

  return {
    subject: `${digest.title} — הסיכום היומי שלכם`,
    text: textSections.join('\n'),
    html: `
      <div dir="rtl" lang="he" style="font-family: Heebo, Arial, sans-serif; color: #26352F; line-height: 1.7; max-width: 560px; margin: 0 auto; background: #FAF7F0; padding: 24px; border-radius: 12px;">
        <h1 style="font-size: 20px; color: #21483C; margin: 0 0 6px;">${escapeHtml(digest.title)}</h1>
        <p style="margin: 0;">${escapeHtml(digest.message)}</p>
        ${htmlTasks}
        ${htmlOverdue}
        ${htmlEvents}
        ${htmlFeeding}
        <p style="margin: 28px 0 0;">
          <a href="${escapeHtml(link)}" style="display: inline-block; background: #21483C; color: #FAF7F0; padding: 10px 22px; border-radius: 8px; text-decoration: none;">
            פתיחת האפליקציה
          </a>
        </p>
        <p style="margin: 18px 0 0; color: #6b7269; font-size: 13px;">
          מיילים נשלחים רק אם הפעלתם את ״סיכום יומי באימייל״ בהגדרות.
        </p>
      </div>
    `.trim(),
  };
};
