/**
 * Single import surface for the web app's API types.
 *
 * The canonical definitions live in `@shlanu/shared-types` so the API and the
 * web client cannot drift apart; anything purely presentational is added here.
 */
export type {
  BabyColor,
  BabyLog,
  BabyLogType,
  BabyProfile,
  Budget,
  BudgetCycle,
  BudgetInsight,
  BudgetSummary,
  CalendarEvent,
  CategoryKind,
  Currency,
  CurrentFamily,
  DashboardData,
  Expense,
  FamilyInvitation,
  FamilyMember,
  Family,
  FamilyCategories,
  GoogleCalendarStatus,
  GoogleCalendarSyncResult,
  InvitationPreview,
  InvitationStatus,
  LastMonthSummary,
  Locale,
  PersonalBudgetSummary,
  ShoppingItem,
  Notification,
  NotificationPreferences,
  NotificationType,
  Task,
  TaskPriority,
  TaskStatus,
  UserProfile,
  UserRole,
} from '@shlanu/shared-types';

import type {
  BabyLog,
  BabyProfile,
  DashboardData as SharedDashboardData,
  Expense as SharedExpense,
} from '@shlanu/shared-types';

/** Envelope used by every list endpoint. */
export interface ListResponse<T> {
  data: T[];
}

/**
 * A page of a paginated list. `hasMore` is the server's answer to "is there
 * another page?", so the client never has to ask for an empty one to find out.
 */
export interface Page<T> {
  data: T[];
  hasMore: boolean;
}

/** `GET /api/v1/dashboard` — the shared shape plus the recent-expense list. */
export interface DashboardPayload extends Omit<SharedDashboardData, 'budget'> {
  budget: SharedDashboardData['budget'] & { recentExpenses: SharedExpense[] };
}

/** One baby a caregiver was invited to, across families. */
export interface CaregiverBaby {
  accessId: string;
  familyId: string;
  familyName: string;
  baby: BabyProfile;
  lastLog: BabyLog | null;
}

export interface CaregiverAccessInfo {
  id: string;
  babyProfileId: string;
  babyName: string;
  caregiverName: string;
  caregiverEmail: string;
  createdAt: string;
}

export interface CaregiverInvitationInfo {
  id: string;
  babyProfileId: string;
  babyName: string;
  email: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface CaregiverInvitationPreview {
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED';
  email: string | null;
  babyName: string;
  familyName: string;
  expiresAt: string;
}
