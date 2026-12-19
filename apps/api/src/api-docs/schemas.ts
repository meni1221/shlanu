import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/*
 * Response shapes for the API docs.
 *
 * These classes exist only so `/api/docs` can show what a route returns: the
 * server itself serializes Prisma rows. Every field mirrors the model
 * and the shared types in `@shlanu/shared-types`, so a change to either side
 * has one obvious place to land here as well.
 */

export class ErrorResponseDto {
  @ApiProperty({ example: 404 })
  statusCode: number;

  @ApiProperty({
    example: 'הפריט המבוקש לא נמצא',
    description: 'A human-readable message in Hebrew. Validation failures send an array.',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];

  @ApiPropertyOptional({ example: 'Not Found' })
  error?: string;
}

export class SuccessResponseDto {
  @ApiProperty({ example: true })
  success: boolean;
}

export class SessionUserDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  id: string;

  @ApiProperty({ example: 'demo@shlanu.app' })
  email: string;

  @ApiProperty({ example: 'ישראל ישראלי' })
  displayName: string;

  @ApiProperty({ enum: ['he', 'en'], example: 'he' })
  preferredLocale: 'he' | 'en';

  @ApiPropertyOptional({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId?: string;
}

export class AuthSessionDto {
  @ApiProperty({ type: SessionUserDto })
  user: SessionUserDto;
}

export class NotificationPreferencesDto {
  @ApiProperty({ example: true })
  taskAssigned: boolean;

  @ApiProperty({ example: true })
  taskDueSoon: boolean;

  @ApiProperty({ example: true })
  eventReminder: boolean;

  @ApiProperty({ example: true, description: 'One morning summary a day, at 07:00 local time.' })
  dailyDigest: boolean;

  @ApiProperty({ example: true })
  expenseAdded: boolean;

  @ApiProperty({ example: true })
  babyLog: boolean;

  @ApiProperty({ example: true })
  weeklySummary: boolean;

  @ApiProperty({ example: true, description: 'The monthly expense summary, on the 1st.' })
  monthlySummary: boolean;
}

export class UserProfileDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  id: string;

  @ApiProperty({ example: 'demo@shlanu.app' })
  email: string;

  @ApiProperty({ example: 'ישראל ישראלי' })
  displayName: string;

  @ApiProperty({ enum: ['he', 'en'], example: 'he' })
  preferredLocale: 'he' | 'en';

  @ApiProperty({ example: 'Asia/Jerusalem' })
  timezone: string;

  @ApiProperty({ type: NotificationPreferencesDto })
  notificationPreferences: NotificationPreferencesDto;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;
}

export class FamilyDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  id: string;

  @ApiProperty({ example: 'משפחת ישראלי' })
  name: string;

  @ApiProperty({ enum: ['he', 'en'], example: 'he' })
  defaultLocale: 'he' | 'en';

  @ApiProperty({ enum: ['ILS', 'USD', 'EUR', 'GBP'], example: 'ILS' })
  defaultCurrency: string;

  @ApiProperty({ example: 'Asia/Jerusalem' })
  timezone: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  updatedAt: string;
}

export class FamilySummaryDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  id: string;

  @ApiProperty({ example: 'משפחת ישראלי' })
  name: string;

  @ApiProperty({ enum: ['OWNER', 'MEMBER'], example: 'OWNER' })
  role: string;

  @ApiProperty({ enum: ['ILS', 'USD', 'EUR', 'GBP'], example: 'ILS' })
  defaultCurrency: string;

  @ApiProperty({ example: 'Asia/Jerusalem' })
  timezone: string;
}

export class CurrentFamilyDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  id: string;

  @ApiProperty({ example: 'משפחת ישראלי' })
  name: string;

  @ApiProperty({ example: 'ILS' })
  defaultCurrency: string;

  @ApiProperty({ example: 'he' })
  defaultLocale: string;

  @ApiProperty({ example: 'Asia/Jerusalem' })
  timezone: string;

  @ApiProperty({ example: 2 })
  memberCount: number;
}

export class FamilyMemberDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  id: string;

  @ApiProperty({ example: 'ישראל ישראלי' })
  displayName: string;

  @ApiProperty({ example: 'demo@shlanu.app' })
  email: string;

  @ApiProperty({ enum: ['OWNER', 'MEMBER'], example: 'OWNER' })
  role: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  joinedAt: string;

  @ApiProperty({ example: true, description: 'Marks the caller in the list.' })
  isYou: boolean;
}

export class FamilyInvitationDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a333' })
  id: string;

  @ApiProperty({ example: 'sarah@example.com' })
  email: string;

  @ApiProperty({ enum: ['OWNER', 'MEMBER'], example: 'MEMBER' })
  role: string;

  @ApiProperty({ enum: ['PENDING', 'ACCEPTED', 'EXPIRED'], example: 'PENDING' })
  status: string;

  @ApiProperty({ example: '2026-01-19T09:00:00.000Z' })
  expiresAt: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;
}

export class InvitationCreatedDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a333' })
  id: string;

  @ApiProperty({ example: 'sarah@example.com' })
  email: string;

  @ApiProperty({ enum: ['OWNER', 'MEMBER'], example: 'MEMBER' })
  role: string;

  @ApiProperty({
    example: 'https://shlanu.app/invite/8f2c…',
    description: 'The one-time link to send to the invitee. The token is not stored in clear text.',
  })
  inviteUrl: string;

  @ApiProperty({
    example: true,
    description: 'Whether the invitation mail left the server (false when mail is not configured).',
  })
  emailSent: boolean;

  @ApiProperty({ example: '2026-01-19T09:00:00.000Z' })
  expiresAt: string;
}

export class InvitationPreviewDto {
  @ApiProperty({ example: 'sarah@example.com', description: 'The only address that can accept.' })
  email: string;

  @ApiProperty({ example: 'משפחת לוי' })
  familyName: string;

  @ApiProperty({ enum: ['OWNER', 'MEMBER'], example: 'MEMBER' })
  role: string;

  @ApiProperty({ enum: ['PENDING', 'ACCEPTED', 'EXPIRED'], example: 'PENDING' })
  status: string;

  @ApiProperty({ example: '2026-01-19T09:00:00.000Z' })
  expiresAt: string;
}

export class AcceptInvitationResultDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;
}

export class TaskDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a444' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: 'קניות שבועיות' })
  title: string;

  @ApiPropertyOptional({ example: 'לקנות מזון לשבוע' })
  description?: string;

  @ApiProperty({ enum: ['OPEN', 'IN_PROGRESS', 'COMPLETED'], example: 'OPEN' })
  status: string;

  @ApiProperty({ enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], example: 'MEDIUM' })
  priority: string;

  @ApiPropertyOptional({ example: 'בית' })
  category?: string;

  @ApiPropertyOptional({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  assigneeUserId?: string;

  @ApiPropertyOptional({ example: '2026-01-12T17:00:00.000Z' })
  dueAt?: string;

  @ApiPropertyOptional({ example: '2026-01-12T17:00:00.000Z' })
  completedAt?: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  createdByUserId: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  updatedAt: string;
}

export class CalendarEventDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a555' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: 'ארוחת ערב משפחתית' })
  title: string;

  @ApiPropertyOptional({ example: 'בסלון' })
  description?: string;

  @ApiProperty({ example: '2026-01-12T17:00:00.000Z' })
  startsAt: string;

  @ApiProperty({ example: '2026-01-12T19:00:00.000Z' })
  endsAt: string;

  @ApiProperty({ example: false })
  isAllDay: boolean;

  @ApiProperty({ example: 'Asia/Jerusalem' })
  timezone: string;

  @ApiPropertyOptional({ example: 'בית' })
  location?: string;

  @ApiPropertyOptional({ example: 'משפחה' })
  category?: string;

  @ApiProperty({ enum: ['SHLANU', 'GOOGLE'], example: 'SHLANU' })
  source: 'SHLANU' | 'GOOGLE';

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  createdByUserId: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  updatedAt: string;
}

export class BabyProfileDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a666' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: 'נועה' })
  displayName: string;

  @ApiPropertyOptional({ example: '2025-11-12T00:00:00.000Z' })
  dateOfBirth?: string;

  @ApiProperty({ enum: ['forest', 'gold', 'sage', 'ink'], example: 'gold' })
  color: string;

  @ApiProperty({ example: true })
  trackingEnabled: boolean;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  updatedAt: string;
}

export class BabyLogDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a777' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a666' })
  babyProfileId: string;

  @ApiProperty({ enum: ['FEEDING', 'SLEEP', 'DIAPER', 'NOTE'], example: 'FEEDING' })
  type: string;

  @ApiProperty({ example: '2026-01-12T07:30:00.000Z' })
  occurredAt: string;

  @ApiPropertyOptional({ example: '2026-01-12T08:10:00.000Z' })
  endedAt?: string;

  @ApiPropertyOptional({ example: { amountMl: 120 }, type: 'object', additionalProperties: true })
  details?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 'אכלה טוב' })
  note?: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  createdByUserId: string;

  @ApiProperty({ example: '2026-01-12T07:30:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-12T07:30:00.000Z' })
  updatedAt: string;
}

export class BudgetDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a888' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: 'תקציב חודשי' })
  name: string;

  @ApiProperty({ example: 15000 })
  amount: number;

  @ApiProperty({ example: 'ILS' })
  currency: string;

  @ApiProperty({ enum: ['MONTHLY', 'YEARLY'], example: 'MONTHLY' })
  period: string;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
    description: 'The family member this budget belongs to, or null for a shared budget.',
  })
  memberUserId?: string | null;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  updatedAt: string;
}

export class BudgetCycleDto {
  @ApiProperty({ example: '2026-12-10T00:00:00.000Z', description: 'The cycle starts here.' })
  start: string;

  @ApiProperty({ example: '2027-01-10T00:00:00.000Z', description: 'The next cycle starts here.' })
  end: string;

  @ApiProperty({
    example: '2026-12-10T00:00:00.000Z',
    description: 'The configured start, before any manual reset.',
  })
  configuredStart: string;

  @ApiProperty({ example: 10, description: 'The day of month the family chose, 1–28.' })
  startDay: number;

  @ApiProperty({ example: false, description: 'True when the owner reset the running cycle.' })
  isManuallyReset: boolean;
}

export class MemberExpenseDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a999' })
  id: string;

  @ApiProperty({ example: 1350 })
  amount: number;

  @ApiProperty({ example: 'ILS' })
  currency: string;

  @ApiProperty({ example: 'סופר' })
  category: string;

  @ApiProperty({ required: false, example: 'קניות לשבת' })
  description?: string;

  @ApiProperty({ example: '2026-12-19T18:00:00.000Z' })
  occurredAt: string;
}

export class PersonalBudgetSummaryDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  userId: string;

  @ApiProperty({ example: 'דנה כהן' })
  displayName: string;

  @ApiProperty({ example: 1500, description: 'Sum of this member’s monthly budgets.' })
  budgetTotal: number;

  @ApiProperty({ example: 620, description: 'Cycle expenses attributed to this member.' })
  spent: number;

  @ApiProperty({ example: 880 })
  remaining: number;

  @ApiProperty({
    type: [MemberExpenseDto],
    description: 'This member’s cycle expenses, newest first, up to 50.',
  })
  expenses: MemberExpenseDto[];
}

export class CategoryShareDto {
  @ApiProperty({ example: 'מזון' })
  category: string;

  @ApiProperty({ example: 1350 })
  amount: number;

  @ApiProperty({ example: 66.5, description: 'Share of the month, 0–100.' })
  percent: number;
}

export class LastMonthSummaryDto {
  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  start: string;

  @ApiProperty({ example: '2026-02-01T00:00:00.000Z' })
  end: string;

  @ApiProperty({ example: 2030 })
  total: number;

  @ApiProperty({ type: [CategoryShareDto] })
  categories: CategoryShareDto[];
}

export class BudgetSummaryDto {
  @ApiProperty({ example: 2030, description: 'Expenses in the current cycle.' })
  monthlyExpenses: number;

  @ApiProperty({ example: 15000, description: 'Sum of the shared monthly budgets.' })
  budgetTotal: number;

  @ApiProperty({ example: 12970 })
  remaining: number;

  @ApiProperty({ type: [PersonalBudgetSummaryDto] })
  personalBudgets: PersonalBudgetSummaryDto[];

  @ApiProperty({ type: BudgetCycleDto })
  cycle: BudgetCycleDto;

  @ApiProperty({ type: LastMonthSummaryDto, description: 'The previous calendar month, by category.' })
  lastMonth: LastMonthSummaryDto;
}

export class ExpenseDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a999' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: 1350 })
  amount: number;

  @ApiProperty({ example: 'ILS' })
  currency: string;

  @ApiProperty({ example: 'מזון' })
  category: string;

  @ApiPropertyOptional({ example: 'קניות שבועיות' })
  description?: string;

  @ApiProperty({ example: '2026-01-11T09:00:00.000Z' })
  occurredAt: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  createdByUserId: string;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
    description: 'The family member this expense is attributed to, or null when shared.',
  })
  spentByUserId?: string | null;

  @ApiProperty({ example: '2026-01-11T09:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-11T09:00:00.000Z' })
  updatedAt: string;
}

export class ShoppingItemDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a777' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: 'חלב' })
  name: string;

  @ApiPropertyOptional({ example: '2', nullable: true })
  quantity?: string | null;

  @ApiProperty({ example: false })
  isBought: boolean;

  @ApiPropertyOptional({ example: '2026-01-12T17:00:00.000Z', nullable: true })
  boughtAt?: string | null;

  @ApiPropertyOptional({ example: '65f1c2a9b4d3e2a1c8f0a111', nullable: true })
  createdByUserId?: string | null;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  updatedAt: string;
}

export class NotificationDto {
  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0b111' })
  id: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a222' })
  familyId: string;

  @ApiProperty({ example: '65f1c2a9b4d3e2a1c8f0a111' })
  recipientUserId: string;

  @ApiProperty({
    enum: [
      'TASK_ASSIGNED',
      'TASK_DUE_SOON',
      'EVENT_REMINDER',
      'DAILY_DIGEST',
      'EXPENSE_ADDED',
      'WEEKLY_SUMMARY',
      'INVITATION',
      'SYSTEM',
    ],
    example: 'TASK_DUE_SOON',
  })
  type: string;

  @ApiProperty({ example: 'תשלום ארנונה מתקרב' })
  title: string;

  @ApiProperty({ example: 'המשימה "תשלום ארנונה" עברה את תאריך היעד' })
  message: string;

  @ApiPropertyOptional({ example: 'Task' })
  relatedEntityType?: string;

  @ApiPropertyOptional({ example: '65f1c2a9b4d3e2a1c8f0a444' })
  relatedEntityId?: string;

  @ApiPropertyOptional({ example: null, nullable: true })
  readAt?: string | null;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  createdAt: string;
}

export class UnreadCountDto {
  @ApiProperty({ example: 3 })
  count: number;
}

export class MarkAllReadDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 4 })
  updated: number;
}

export class DeleteProfileResultDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 12, description: 'Logs removed along with the profile.' })
  deletedLogs: number;
}

export class DashboardTasksDto {
  @ApiProperty({ type: [TaskDto] })
  today: TaskDto[];

  @ApiProperty({ type: [TaskDto] })
  overdue: TaskDto[];

  @ApiProperty({ type: [TaskDto] })
  upcoming: TaskDto[];
}

export class DashboardEventsDto {
  @ApiProperty({ type: [CalendarEventDto] })
  today: CalendarEventDto[];

  @ApiProperty({ type: [CalendarEventDto] })
  upcoming: CalendarEventDto[];
}

export class DashboardBabyDto {
  @ApiProperty({ type: [BabyLogDto] })
  recent: BabyLogDto[];

  @ApiProperty({ type: [BabyProfileDto] })
  profiles: BabyProfileDto[];
}

export class DashboardBudgetDto {
  @ApiProperty({ example: 2030 })
  monthlyExpenses: number;

  @ApiProperty({ example: 15000 })
  budgetAmount: number;

  @ApiProperty({ example: 12970 })
  remaining: number;

  @ApiProperty({ example: { מזון: 1350, תחבורה: 420 }, type: 'object', additionalProperties: { type: 'number' } })
  categoryBreakdown: Record<string, number>;

  @ApiProperty({ type: [ExpenseDto] })
  recentExpenses: ExpenseDto[];
}

export class DashboardNotificationsDto {
  @ApiProperty({ type: [NotificationDto] })
  unread: NotificationDto[];

  @ApiProperty({ example: 1 })
  unreadCount: number;
}

export class DashboardDto {
  @ApiProperty({ type: DashboardTasksDto })
  tasks: DashboardTasksDto;

  @ApiProperty({ type: DashboardEventsDto })
  events: DashboardEventsDto;

  @ApiProperty({ type: DashboardBabyDto })
  babyLogs: DashboardBabyDto;

  @ApiProperty({ type: DashboardBudgetDto })
  budget: DashboardBudgetDto;

  @ApiProperty({ type: DashboardNotificationsDto })
  notifications: DashboardNotificationsDto;
}

export class HealthDto {
  @ApiProperty({ enum: ['healthy', 'unhealthy'], example: 'healthy' })
  status: string;

  @ApiProperty({ example: '2026-01-12T09:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: 123 })
  uptimeSeconds: number;

  @ApiProperty({ example: { database: 'connected' } })
  services: { database: string };
}

/** Whether the server can push, and the public key the browser subscribes with. */
export class PushConfigDto {
  @ApiProperty({
    example: true,
    description: 'False when the server has no VAPID keys; the settings switch is hidden.',
  })
  enabled: boolean;

  @ApiProperty({
    example: 'BE32j94DZQ79F3yB8QJff8458vX3ELPcDyQ7cheFBEhcocV-1EASMEAWYKHVVNPnaj0ZsO9EuTFGFlLgZZXrGQ0',
    nullable: true,
    type: String,
    description: 'The VAPID public key, or null when push is off.',
  })
  publicKey: string | null;
}

/** The answer to subscribing, unsubscribing or sending a test. */
export class PushActionResultDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({
    example: 1,
    required: false,
    description: 'How many devices were removed (unsubscribe only).',
  })
  removed?: number;
}

export class DigestMessageDto {
  @ApiProperty({ example: 'בוקר טוב, ישראל' })
  title: string;

  @ApiProperty({ example: '3 משימות להיום · ב-17:30: רופא שיניים · האכלה אחרונה לפני 4 שעות' })
  message: string;
}

export class DigestRunStatsDto {
  @ApiProperty({
    example: { outsideHour: 4, disabled: 1, alreadySent: 0, nothingToday: 2 },
    description: 'Why each member was left out of this run.',
  })
  skipped: {
    outsideHour: number;
    disabled: number;
    alreadySent: number;
    nothingToday: number;
  };

  @ApiProperty({ example: 7, description: 'The local hour the run was aimed at.' })
  hour: number;

  @ApiProperty({ example: '2026-12-16T05:00:00.000Z' })
  checkedAt: string;
}

export class DigestRunDto extends DigestRunStatsDto {
  @ApiProperty({ example: 3 })
  sent: number;

  @ApiProperty({ example: 0 })
  failed: number;
}

export class DigestPreviewDto {
  @ApiProperty({ type: DigestMessageDto, nullable: true })
  data: DigestMessageDto | null;
}

export class GoogleCalendarStatusDto {
  @ApiProperty({
    example: true,
    description: 'False when the server has no Google OAuth client secret; connect is then unavailable.',
  })
  configured: boolean;

  @ApiProperty({ example: true })
  connected: boolean;

  @ApiProperty({ example: true, description: 'Only the family owner can connect, sync or disconnect.' })
  canManage: boolean;

  @ApiProperty({
    example: 'family@gmail.com',
    nullable: true,
    type: String,
    description: 'The Google account whose primary calendar is linked.',
  })
  accountEmail: string | null;

  @ApiProperty({ example: 'primary', nullable: true, type: String })
  calendarId: string | null;

  @ApiProperty({ example: '2026-12-17T09:00:00.000Z', nullable: true, type: String })
  lastSyncedAt: string | null;
}

export class GoogleCalendarSyncResultDto {
  @ApiProperty({ example: 2, description: 'Local events pushed to Google.' })
  pushed: number;

  @ApiProperty({ example: 3, description: 'New Google events pulled into Shlanu.' })
  pulled: number;

  @ApiProperty({ example: 1, description: 'Linked events updated from Google.' })
  updated: number;

  @ApiProperty({ example: 1, description: 'Linked events removed from Google and here.' })
  deleted: number;

  @ApiProperty({ example: '2026-12-17T09:00:00.000Z' })
  lastSyncedAt: string;
}

/** Every response model, so `SwaggerModule` can resolve `$ref`s without guessing. */
export const RESPONSE_MODELS = [
  ErrorResponseDto,
  SuccessResponseDto,
  SessionUserDto,
  AuthSessionDto,
  NotificationPreferencesDto,
  UserProfileDto,
  FamilyDto,
  FamilySummaryDto,
  CurrentFamilyDto,
  FamilyMemberDto,
  FamilyInvitationDto,
  InvitationCreatedDto,
  InvitationPreviewDto,
  AcceptInvitationResultDto,
  TaskDto,
  CalendarEventDto,
  BabyProfileDto,
  BabyLogDto,
  BudgetDto,
  PersonalBudgetSummaryDto,
  BudgetSummaryDto,
  BudgetCycleDto,
  ExpenseDto,
  NotificationDto,
  UnreadCountDto,
  MarkAllReadDto,
  DeleteProfileResultDto,
  DashboardTasksDto,
  DashboardEventsDto,
  DashboardBabyDto,
  DashboardBudgetDto,
  DashboardNotificationsDto,
  DashboardDto,
  HealthDto,
  PushConfigDto,
  PushActionResultDto,
  DigestMessageDto,
  DigestRunDto,
  DigestPreviewDto,
  GoogleCalendarStatusDto,
  GoogleCalendarSyncResultDto,
];
