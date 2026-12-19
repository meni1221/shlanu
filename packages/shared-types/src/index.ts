// Shared types for Shlanu

export type Locale = 'he' | 'en';
export type Direction = 'rtl' | 'ltr';
export type Currency = 'ILS' | 'USD' | 'EUR' | 'GBP';

export type UserRole = 'OWNER' | 'MEMBER';
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type BabyLogType = 'FEEDING' | 'SLEEP' | 'DIAPER' | 'NOTE';
export type FeedingType = 'BREAST' | 'BOTTLE' | 'SOLID';
export type DiaperType = 'WET' | 'DIRTY' | 'BOTH';
/** The three places a category can be attached to something. */
export type CategoryKind = 'task' | 'event' | 'expense';

/** Custom categories a family added on top of the built-in presets. */
export interface FamilyCategories {
  task: string[];
  event: string[];
  expense: string[];
}

export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_DUE_SOON'
  | 'EVENT_REMINDER'
  | 'DAILY_DIGEST'
  | 'EXPENSE_ADDED'
  | 'WEEKLY_SUMMARY'
  | 'INVITATION'
  | 'SYSTEM';

export interface User {
  id: string;
  email: string;
  displayName: string;
  preferredLocale: Locale;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface Family {
  id: string;
  name: string;
  defaultLocale: Locale;
  defaultCurrency: Currency;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMembership {
  id: string;
  familyId: string;
  userId: string;
  role: UserRole;
  joinedAt: string;
}

/** A member of the active family, as returned by `GET /api/v1/families/members`. */
export interface FamilyMember {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  joinedAt: string;
  isYou: boolean;
}

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED';

/** A pending/accepted/expired invitation for the active family. */
export interface FamilyInvitation {
  id: string;
  email: string;
  role: UserRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
}

/** `GET /api/v1/families/current`. */
export interface CurrentFamily {
  id: string;
  name: string;
  defaultCurrency: Currency;
  defaultLocale: Locale;
  timezone: string;
  memberCount: number;
}

/** Which notifications a member wants to receive. */
export interface NotificationPreferences {
  taskAssigned: boolean;
  taskDueSoon: boolean;
  eventReminder: boolean;
  dailyDigest: boolean;
  expenseAdded: boolean;
  babyLog: boolean;
  weeklySummary: boolean;
  monthlySummary: boolean;
}

/** `GET/PATCH /api/v1/settings/profile` — never includes password material. */
export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  preferredLocale: Locale;
  timezone: string;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
}

export interface Task {
  id: string;
  familyId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  category?: string;
  assigneeUserId?: string;
  dueAt?: string;
  completedAt?: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

/** One line on the family's shopping list. `quantity` is free text. */
export interface ShoppingItem {
  id: string;
  familyId: string;
  name: string;
  quantity?: string | null;
  isBought: boolean;
  boughtAt?: string | null;
  createdByUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  familyId: string;
  title: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  isAllDay: boolean;
  timezone: string;
  location?: string;
  category?: string;
  /** Minutes before the event to remind the family; null means no reminder. */
  reminderMinutes?: number | null;
  source?: 'SHLANU' | 'GOOGLE';
  /** True when the event is mirrored in the connected Google calendar, so deleting it here deletes it there too. */
  syncedToGoogle?: boolean;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

/** The colours a baby can be marked with. The web maps each to a brand token. */
export type BabyColor = 'forest' | 'gold' | 'sage' | 'ink';

export interface BabyProfile {
  id: string;
  familyId: string;
  displayName: string;
  dateOfBirth?: string;
  color: BabyColor;
  trackingEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BabyLog {
  id: string;
  familyId: string;
  babyProfileId: string;
  type: BabyLogType;
  occurredAt: string;
  endedAt?: string;
  details?: Record<string, unknown>;
  note?: string;
  createdByUserId: string;
  /** Who reported this activity, for the timeline; null for old rows. */
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  familyId: string;
  name: string;
  amount: number;
  currency: Currency;
  period: string;
  memberUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  familyId: string;
  amount: number;
  currency: Currency;
  category: string;
  description?: string;
  occurredAt: string;
  createdByUserId: string;
  spentByUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * The family's budget month. It starts on `startDay` (1–28), or later when the
 * owner reset the running cycle, and ends when the next one starts.
 */
export interface BudgetCycle {
  start: string;
  end: string;
  configuredStart: string;
  startDay: number;
  isManuallyReset: boolean;
}

/** One expense behind a member's cycle total. */
export interface MemberExpense {
  id: string;
  amount: number;
  currency: Currency;
  category: string;
  description?: string;
  occurredAt: string;
}

/** Totals for one family member's personal budgets. */
export interface PersonalBudgetSummary {
  userId: string;
  displayName: string;
  budgetTotal: number;
  spent: number;
  remaining: number;
  /** This member's expenses this cycle, newest first (up to 50). */
  expenses: MemberExpense[];
}

/** One rule-based, descriptive budget insight. Computed on the server. */
export interface BudgetInsight {
  kind:
    | 'overspend-forecast'
    | 'pace'
    | 'category-growth'
    | 'savings'
    | 'top-category'
    | 'large-expense'
    | 'busy-day';
  tone: 'positive' | 'warning' | 'neutral';
  text: string;
}

/** `GET /api/v1/budget/summary`. */
/** One category's share of a month's spending. */
export interface CategoryShare {
  category: string;
  amount: number;
  /** Share of the month's total, 0–100, one decimal. */
  percent: number;
}

/** The previous calendar month's spending, by category. */
export interface LastMonthSummary {
  start: string;
  end: string;
  total: number;
  categories: CategoryShare[];
}

export interface BudgetSummary {
  monthlyExpenses: number;
  budgetTotal: number;
  remaining: number;
  personalBudgets: PersonalBudgetSummary[];
  cycle: BudgetCycle;
  insights: BudgetInsight[];
  lastMonth: LastMonthSummary;
}

/** `GET /api/v1/calendar/google/status`. */
export interface GoogleCalendarStatus {
  configured: boolean;
  connected: boolean;
  canManage: boolean;
  accountEmail: string | null;
  calendarId: string | null;
  lastSyncedAt: string | null;
}

/** `POST /api/v1/calendar/google/sync`. */
export interface GoogleCalendarSyncResult {
  pushed: number;
  pulled: number;
  updated: number;
  deleted: number;
  lastSyncedAt: string;
}

/** `GET /api/v1/families/invitations/preview` — what an invite link opens. */
export interface InvitationPreview {
  email: string;
  familyName: string;
  role: UserRole;
  status: InvitationStatus;
  expiresAt: string;
}

export interface Notification {
  id: string;
  familyId: string;
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  readAt?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  familyId: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  safeMetadata?: Record<string, unknown>;
  createdAt: string;
}

// API Response types
export interface ApiResponse<T> {
  data: T;
  meta?: {
    page: number;
    perPage: number;
    total: number;
  };
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

// Auth types
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  preferredLocale: Locale;
}

export interface AuthResponse {
  user: User;
  family?: Family;
}

// Dashboard types
export interface DashboardData {
  tasks: {
    today: Task[];
    overdue: Task[];
    upcoming: Task[];
  };
  events: {
    today: CalendarEvent[];
    upcoming: CalendarEvent[];
  };
  babyLogs: {
    recent: BabyLog[];
    profiles: BabyProfile[];
  };
  budget: {
    monthlyExpenses: number;
    budgetAmount: number;
    remaining: number;
    categoryBreakdown: Record<string, number>;
  };
  notifications: {
    unread: Notification[];
    unreadCount: number;
  };
}
