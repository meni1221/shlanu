/**
 * The morning digest, as one push-sized sentence.
 *
 * The message has to answer "what does today look like?" in the notification
 * shade, before the app is opened, so it is built here from facts and not from
 * HTML: tasks due today, their overdue leftovers, today's events and the last
 * feeding if a baby is being tracked.
 *
 * A day with nothing on it produces no message at all. A notification that says
 * "nothing today" is noise, and noise is how people turn notifications off.
 */

export interface DigestTask {
  title: string;
  dueAt: Date | null;
}

export interface DigestEvent {
  title: string;
  startsAt: Date;
  isAllDay: boolean;
}

export interface DigestBaby {
  lastFeedingAt: Date | null;
}

export interface DigestInput {
  now: Date;
  timeZone: string;
  displayName: string;
  /** Open tasks due today, assigned to this person or to nobody. */
  tasks: DigestTask[];
  /** Open tasks already past their due date, same filter. */
  overdueCount: number;
  /** Events that start today, family-wide. */
  events: DigestEvent[];
  /** `null` when the family does not track a baby. */
  baby: DigestBaby | null;
}

export interface DigestMessage {
  title: string;
  message: string;
}

/** A push body is read at a glance; beyond this the shadow clips it anyway. */
const MAX_MESSAGE_LENGTH = 160;

const HOUR_MS = 60 * 60 * 1000;

/** "17:30" on the family's clock, whatever the server's zone is. */
export const formatTime = (date: Date, timeZone: string): string => {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
};

/** "שעה", "3 שעות" — a rough distance, which is all a summary needs. */
export const formatHoursAgo = (now: Date, then: Date): string => {
  const hours = Math.floor((now.getTime() - then.getTime()) / HOUR_MS);

  if (hours < 1) return 'פחות משעה';
  if (hours === 1) return 'שעה';
  return `${hours} שעות`;
};

const countOf = (count: number, one: string, many: string): string =>
  count === 1 ? one : `${count} ${many}`;

const describeTasks = (tasks: DigestTask[], overdueCount: number): string[] => {
  const parts: string[] = [];

  if (tasks.length > 0) {
    parts.push(countOf(tasks.length, 'משימה אחת להיום', 'משימות להיום'));
  }

  if (overdueCount > 0) {
    parts.push(countOf(overdueCount, 'משימה אחת באיחור', 'משימות באיחור'));
  }

  return parts;
};

const describeEvents = (events: DigestEvent[], timeZone: string): string[] => {
  if (events.length === 0) return [];

  if (events.length > 1) {
    return [countOf(events.length, 'אירוע אחד היום', 'אירועים היום')];
  }

  const [event] = events;
  const when = event.isAllDay ? 'כל היום' : `ב-${formatTime(event.startsAt, timeZone)}`;

  return [`${when}: ${event.title}`];
};

const describeBaby = (now: Date, baby: DigestBaby | null): string[] => {
  if (!baby?.lastFeedingAt) return [];

  const age = now.getTime() - baby.lastFeedingAt.getTime();
  if (age > 24 * HOUR_MS) return [];

  return [`האכלה אחרונה לפני ${formatHoursAgo(now, baby.lastFeedingAt)}`];
};

const firstNameOf = (displayName: string): string => {
  const [first] = displayName.trim().split(/\s+/);
  return first || displayName.trim();
};

const truncate = (message: string): string => {
  if (message.length <= MAX_MESSAGE_LENGTH) return message;

  const clipped = message.slice(0, MAX_MESSAGE_LENGTH);
  const lastSeparator = clipped.lastIndexOf(' · ');

  return `${(lastSeparator > 0 ? clipped.slice(0, lastSeparator) : clipped).trimEnd()}…`;
};

export const buildDigest = ({
  now,
  timeZone,
  displayName,
  tasks,
  overdueCount,
  events,
  baby,
}: DigestInput): DigestMessage | null => {
  const parts = [
    ...describeTasks(tasks, overdueCount),
    ...describeEvents(events, timeZone),
    ...describeBaby(now, baby),
  ];

  if (parts.length === 0) return null;

  return {
    title: `בוקר טוב, ${firstNameOf(displayName)}`,
    message: truncate(parts.join(' · ')),
  };
};
