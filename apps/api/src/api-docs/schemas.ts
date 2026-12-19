/*
 * Response shapes for the API docs, split by module under `./schemas/`.
 *
 * These classes exist only so `/api/docs` can show what a route returns: the
 * server itself serializes Prisma rows. Every field mirrors the model
 * and the shared types in `@shlanu/shared-types`, so a change to either side
 * has one obvious place to land here as well. Example and description texts
 * live in `./constants`, next to these schemas.
 *
 * This barrel re-exports every module, so existing imports from
 * `../../api-docs` (which re-exports this file) keep working unchanged.
 */

import { ErrorResponseDto, SuccessResponseDto } from './schemas/common';
import { SessionUserDto, AuthSessionDto } from './schemas/auth';
import {
  NotificationPreferencesDto,
  UserProfileDto,
  DeleteProfileResultDto,
} from './schemas/settings';
import {
  FamilyDto,
  FamilySummaryDto,
  CurrentFamilyDto,
  FamilyMemberDto,
  FamilyInvitationDto,
  InvitationCreatedDto,
  InvitationPreviewDto,
  AcceptInvitationResultDto,
} from './schemas/family';
import { TaskDto } from './schemas/tasks';
import {
  CalendarEventDto,
  GoogleCalendarStatusDto,
  GoogleCalendarSyncResultDto,
} from './schemas/calendar';
import { BabyProfileDto, BabyLogDto } from './schemas/baby';
import {
  BudgetDto,
  PersonalBudgetSummaryDto,
  BudgetSummaryDto,
  BudgetCycleDto,
  ExpenseDto,
} from './schemas/budget';
import {
  NotificationDto,
  UnreadCountDto,
  MarkAllReadDto,
  PushConfigDto,
  PushActionResultDto,
} from './schemas/notifications';
import {
  DashboardTasksDto,
  DashboardEventsDto,
  DashboardBabyDto,
  DashboardBudgetDto,
  DashboardNotificationsDto,
  DashboardDto,
} from './schemas/dashboard';
import { DigestMessageDto, DigestRunDto, DigestPreviewDto } from './schemas/digest';
import { HealthDto } from './schemas/health';

export * from './schemas/common';
export * from './schemas/auth';
export * from './schemas/settings';
export * from './schemas/family';
export * from './schemas/tasks';
export * from './schemas/calendar';
export * from './schemas/baby';
export * from './schemas/budget';
export * from './schemas/shopping';
export * from './schemas/notifications';
export * from './schemas/dashboard';
export * from './schemas/digest';
export * from './schemas/health';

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
