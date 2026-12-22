import { Injectable } from '@nestjs/common';
import { TasksService } from '../tasks/tasks.service';
import { ShoppingService } from '../shopping/shopping.service';
import { CalendarService } from '../calendar/calendar.service';
import { GoogleCalendarService } from '../calendar/google-calendar.service';
import { BudgetService } from '../budget/budget.service';
import { BabyService } from '../baby/baby.service';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { AgentScope, SANDBOX_SCOPES, SANDBOX_TOKEN } from './agent.constants';
import { ApiTokensService, TokenPrincipal } from './api-tokens.service';

interface ToolDef {
  name: string;
  title: string;
  description: string;
  scope: AgentScope | null;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean };
  _meta?: Record<string, unknown>;
}
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
const WR = { readOnlyHint: false, destructiveHint: false, idempotentHint: false };
const DEL = { readOnlyHint: false, destructiveHint: true, idempotentHint: false };
const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: 'string', description, ...extra });
const num = (description: string, extra: Record<string, unknown> = {}) => ({ type: 'number', description, ...extra });
const bool = (description: string) => ({ type: 'boolean', description });
const idProp = (what: string) => str(`${what} id exactly as returned by the matching list tool. Required; never guess ids.`);
const idem = { idempotencyKey: str('Optional client key: retrying with the same key returns the first result instead of duplicating.') };
const paginationProps = {
  limit: { type: 'integer', minimum: 1, maximum: 100, default: 50, description: 'Maximum items to return (1-100, default 50).' },
  cursor: str('Opaque cursor from a previous response nextCursor; omit for the first page.'),
};
const listOutput = (itemDescription: string) => ({
  type: 'object', additionalProperties: false, required: ['items', 'nextCursor', 'hasMore'],
  properties: {
    items: { type: 'array', description: itemDescription, items: { type: 'object', additionalProperties: true } },
    nextCursor: { type: ['string', 'null'], description: 'Opaque cursor for the next page (pass back as the cursor argument with limit), or null on the last page.' },
    hasMore: { type: 'boolean', description: 'True exactly when nextCursor is not null, i.e. another page exists.' },
  },
});
const itemOutput = (description: string) => ({
  type: 'object', additionalProperties: false, required: ['item'],
  properties: { item: { type: 'object', description, additionalProperties: true } },
});
type Props = Record<string, unknown>;
const tool = (
  name: string, title: string, scope: AgentScope, annotations: typeof RO,
  description: string, properties: Props = {}, required: string[] = [],
  outputSchema: Record<string, unknown> = itemOutput('The resulting object including its id where applicable.'),
  _meta?: Record<string, unknown>,
): ToolDef => ({
  name, title, scope, annotations, description, outputSchema, ...(_meta ? { _meta } : {}),
  inputSchema: { type: 'object', additionalProperties: false, properties, ...(required.length ? { required } : {}) },
});
const listTool = (
  name: string, title: string, scope: AgentScope, description: string,
  properties: Props = {}, _meta?: Record<string, unknown>,
) => tool(name, title, scope, RO, description, { ...properties, ...paginationProps }, [],
  listOutput('Items of the token family only, with their id and domain fields.'), _meta);

const taskFields: Props = {
  title: str('Task title in plain language.'),
  description: str('Optional longer details for the task.'),
  priority: str('Optional priority.', { enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] }),
  category: str('Optional category name, e.g. home.'),
  dueAt: str('Optional due date-time, ISO 8601.', { format: 'date-time' }),
  assigneeUserId: str('Optional family member user id to assign, from list_family_members.'),
};
const eventFields: Props = {
  title: str('Event title in plain language.'),
  description: str('Optional longer details for the event.'),
  startsAt: str('Event start, ISO 8601 date-time.', { format: 'date-time' }),
  endsAt: str('Event end, ISO 8601 date-time, after startsAt.', { format: 'date-time' }),
  isAllDay: bool('Optional: true for an all-day event.'),
  timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'),
  location: str('Optional location text.'),
  category: str('Optional category name, e.g. family.'),
  reminderMinutesBefore: { type: ['integer', 'null'], enum: [15, 60, 1440, null], description: 'Optional reminder: 15, 60 or 1440 minutes before; null disables it.' },
};
const budgetFields: Props = {
  name: str('Budget name, 1-60 characters.'),
  amount: num('Budget amount, zero or more.'),
  currency: str('Optional currency code.', { enum: ['ILS', 'USD', 'EUR', 'GBP'] }),
  period: str('Optional budget period.', { enum: ['MONTHLY', 'YEARLY'] }),
  memberUserId: str('Optional family member user id this budget belongs to; omit for a shared family budget.'),
};
const expenseFields: Props = {
  amount: num('Expense amount as a number, e.g. 120.5.'),
  currency: str('Optional currency code; defaults to the family currency.', { enum: ['ILS', 'USD', 'EUR', 'GBP'] }),
  category: str('Expense category, e.g. food. Required when creating.'),
  description: str('Optional description of what was bought.'),
  occurredAt: str('When the expense happened, ISO 8601 date-time.', { format: 'date-time' }),
  spentByUserId: str('Optional family member user id the expense is attributed to, from list_family_members.'),
};
const babyProfileFields: Props = {
  displayName: str('Baby display name, 1-60 characters.'),
  dateOfBirth: str('Optional date of birth, ISO 8601 date.', { format: 'date' }),
  color: str('Optional profile color name from the app palette.'),
  trackingEnabled: bool('Optional: whether baby tracking is enabled for this profile.'),
};
const babyLogFields: Props = {
  type: str('Log type.', { enum: ['FEEDING', 'SLEEP', 'DIAPER', 'NOTE'] }),
  occurredAt: str('When it happened, ISO 8601 date-time.', { format: 'date-time' }),
  endedAt: str('Optional end time (e.g. sleep), ISO 8601 date-time.', { format: 'date-time' }),
  note: str('Optional free-text note.'),
  details: { type: 'object', additionalProperties: true, description: 'Optional structured details, e.g. {"amount":120,"unit":"ml"} for a feeding.' },
};

export const MCP_TOOLS: ToolDef[] = [
  // Tasks
  listTool('list_tasks', 'List family tasks', 'tasks:read',
    'Use when the user asks what family tasks exist, what is still open, or what was completed. Returns the token family tasks newest first as {items, nextCursor, hasMore} with cursor pagination; never returns another family data.',
    { status: str('Filter: open for unfinished, completed for done; omit for all.', { enum: ['open', 'completed'] }) },
    { ui: { resourceUri: 'ui://shlanu/tasks.html' } }),
  tool('get_task', 'Get one family task', 'tasks:read', RO,
    'Use when the user asks about one specific family task and you already have its id from list_tasks. Returns {item} with the full task of the token family only; never guess ids or ask for another family task.',
    { id: idProp('Task') }, ['id']),
  tool('create_task', 'Create a family task', 'tasks:write', WR,
    'Use when the user asks to add a household or family task. Creates it in the token family only and returns {item} with the created task including its id. Confirm the title with the user before calling.',
    { ...taskFields, ...idem }, ['title']),
  tool('update_task', 'Update a family task', 'tasks:write', WR,
    'Use when the user asks to change a family task title, details, priority, category, due date, assignee or status. Updates only the given fields of the task id from list_tasks, in the token family, and returns {item} updated.',
    { id: idProp('Task'), ...taskFields, status: str('Optional new status.', { enum: ['OPEN', 'IN_PROGRESS', 'COMPLETED'] }), ...idem }, ['id']),
  tool('complete_task', 'Complete a family task', 'tasks:write', WR,
    'Use when the user says a specific family task is done. Marks it completed by id within the token family only and returns {item} updated. Get the id from list_tasks first; never guess ids.',
    { id: idProp('Task'), ...idem }, ['id']),
  tool('delete_task', 'Delete a family task', 'tasks:write', DEL,
    'Use only when the user explicitly asks to delete a specific family task. Permanently deletes the task id from list_tasks in the token family and returns {item} with the result. Confirm with the user before calling; this cannot be undone.',
    { id: idProp('Task'), ...idem }, ['id']),
  tool('bulk_delete_tasks', 'Delete several family tasks', 'tasks:write', DEL,
    'Use only when the user explicitly asks to delete several family tasks at once, up to 100. Permanently deletes the given task ids from list_tasks in the token family and returns {item} with the deleted count. Confirm the list first.',
    { ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 100, description: 'Task ids exactly as returned by list_tasks. Required, 1-100 ids.' }, ...idem }, ['ids']),
  // Calendar
  listTool('list_events', 'List family calendar events', 'calendar:read',
    'Use when the user asks about the family schedule or upcoming appointments in a date range. Returns token-family events as {items, nextCursor, hasMore}; defaults to the next 7 days when start/end are omitted.',
    { start: str('Range start, ISO 8601 date-time. Defaults to now.', { format: 'date-time' }),
      end: str('Range end, ISO 8601 date-time. Defaults to 7 days from now.', { format: 'date-time' }) },
    { ui: { resourceUri: 'ui://shlanu/calendar.html' } }),
  tool('create_event', 'Create a calendar event', 'calendar:write', WR,
    'Use when the user asks to add an appointment or event to the family calendar. Creates it in the token family only and returns {item} with the created event including its id. Confirm title and times with the user before calling.',
    { ...eventFields, ...idem }, ['title', 'startsAt', 'endsAt']),
  tool('update_event', 'Update a calendar event', 'calendar:write', WR,
    'Use when the user asks to move or change a family calendar event. Updates only the given fields of the event id from list_events, in the token family, and returns {item} updated. Confirm new times with the user before calling.',
    { id: idProp('Event'), ...eventFields, ...idem }, ['id']),
  tool('delete_event', 'Delete a calendar event', 'calendar:write', DEL,
    'Use only when the user explicitly asks to cancel or delete a specific family calendar event. Permanently deletes the event id from list_events in the token family and returns {item} with the result. Confirm before calling.',
    { id: idProp('Event'), ...idem }, ['id']),
  tool('google_calendar_status', 'Google Calendar connection status', 'calendar:read', RO,
    'Use when the user asks whether Google Calendar is connected to the family calendar or when it last synced. Returns {item} with the connection status of the token user and family only; connecting itself happens in the app.',
    {}),
  tool('sync_google_calendar', 'Sync Google Calendar now', 'calendar:write', WR,
    'Use when the user asks to sync the family calendar with their connected Google Calendar right now instead of waiting for the periodic sync. Runs one sync for the token user and family and returns {item} with the sync result.',
    { ...idem }),
  // Shopping
  listTool('list_shopping', 'List shared shopping items', 'shopping:read',
    'Use when the user asks what is on the shared household shopping list or what still needs buying. Returns token-family shopping items as {items, nextCursor, hasMore} with cursor pagination.'),
  tool('add_shopping_item', 'Add a shopping item', 'shopping:write', WR,
    'Use when the user asks to add something to the shared shopping list. Adds it to the token family list only and returns {item} created. Confirm the item name with the user before calling.',
    { name: str('Item name, e.g. milk. Required, non-empty.'), quantity: str('Optional quantity as free text, e.g. "2".'), ...idem }, ['name']),
  tool('update_shopping_item', 'Update a shopping item', 'shopping:write', WR,
    'Use when the user says an item was bought, or asks to rename it or change its quantity. Updates the shopping item id from list_shopping in the token family (isBought true marks it bought) and returns {item} updated.',
    { id: idProp('Shopping item'), name: str('Optional new item name.'), quantity: str('Optional new quantity as free text.'), isBought: bool('Optional: true marks the item bought, false puts it back on the list.'), ...idem }, ['id']),
  tool('delete_shopping_item', 'Delete a shopping item', 'shopping:write', DEL,
    'Use only when the user explicitly asks to remove a specific item from the shared shopping list. Permanently deletes the item id from list_shopping in the token family and returns {item} with the result. Confirm before calling.',
    { id: idProp('Shopping item'), ...idem }, ['id']),
  tool('clear_bought_shopping', 'Clear bought shopping items', 'shopping:write',
    { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    'Use when the user asks to clear everything already bought from the shared shopping list. Permanently deletes all bought items of the token family and returns {item} with how many were cleared. Confirm with the user before calling.',
    { ...idem }),
  // Budget
  tool('budget_summary', 'Household budget summary', 'budget:read', RO,
    'Use when the user asks how much the household spent this cycle or wants a budget overview. Returns {summary} with current-cycle totals by category and member for the token family only.',
    {}, [], { type: 'object', additionalProperties: false, required: ['summary'],
      properties: { summary: { type: 'object', additionalProperties: true, description: 'Cycle range, total, per-category and per-member breakdowns.' } } }),
  listTool('list_budgets', 'List family budgets', 'budget:read',
    'Use when the user asks which budgets the family set, their amounts, periods or owners. Returns token-family budgets as {items, nextCursor, hasMore} with cursor pagination; use the ids for update_budget or delete_budget.'),
  tool('create_budget', 'Create a family budget', 'budget:write', WR,
    'Use when the user asks to set a new household budget with a name and amount. Creates it for the token family only (optionally for one member) and returns {item} with the created budget including its id. Confirm name and amount first.',
    { ...budgetFields, ...idem }, ['name', 'amount']),
  tool('update_budget', 'Update a family budget', 'budget:write', WR,
    'Use when the user asks to change a budget name, amount, currency, period or owning member. Updates only the given fields of the budget id from list_budgets, in the token family, and returns {item} updated.',
    { id: idProp('Budget'), ...budgetFields, ...idem }, ['id']),
  tool('delete_budget', 'Delete a family budget', 'budget:write', DEL,
    'Use only when the user explicitly asks to delete a specific family budget. Permanently deletes the budget id from list_budgets in the token family (expenses stay) and returns {item} with the result. Confirm with the user before calling.',
    { id: idProp('Budget'), ...idem }, ['id']),
  listTool('list_expenses', 'List family expenses', 'budget:read',
    'Use when the user asks what the household spent money on, recent purchases, or expenses by category or member. Returns token-family expenses newest first as {items, nextCursor, hasMore} with cursor pagination.'),
  tool('create_expense', 'Add a family expense', 'budget:write', WR,
    'Use when the user reports a purchase or asks to record an expense for the household. Adds it to the token family only and returns {item} with the created expense including its id. Confirm amount, category and date with the user first.',
    { ...expenseFields, ...idem }, ['amount', 'category', 'occurredAt']),
  tool('update_expense', 'Update a family expense', 'budget:write', WR,
    'Use when the user asks to correct an expense amount, category, description, date or who paid. Updates only the given fields of the expense id from list_expenses, in the token family, and returns {item} updated.',
    { id: idProp('Expense'), ...expenseFields, ...idem }, ['id']),
  tool('delete_expense', 'Delete a family expense', 'budget:write', DEL,
    'Use only when the user explicitly asks to delete a specific recorded expense. Permanently deletes the expense id from list_expenses in the token family and returns {item} with the result. Confirm with the user before calling; this cannot be undone.',
    { id: idProp('Expense'), ...idem }, ['id']),
  tool('update_budget_cycle', 'Set budget cycle start day', 'budget:write', WR,
    'Use when the user asks to change the day of the month the family budget cycle starts, e.g. salary day. Sets the start day (1-28) for the token family and returns {item} with the updated cycle settings. Confirm the day first.',
    { budgetStartDay: { type: 'integer', minimum: 1, maximum: 28, description: 'Day of month the budget cycle starts, 1-28. Required.' }, ...idem }, ['budgetStartDay']),
  // Baby
  listTool('list_baby_profiles', 'List baby profiles', 'baby:read',
    'Use when the user asks about the baby profiles tracked in the family, or before logging baby activity to get the profile id. Returns token-family baby profiles as {items, nextCursor, hasMore} with cursor pagination.'),
  tool('create_baby_profile', 'Create a baby profile', 'baby:write', WR,
    'Use when the user asks to start tracking a baby in the family app. Creates a baby profile for the token family only and returns {item} with the created profile including its id. Confirm the name with the user before calling.',
    { ...babyProfileFields, ...idem }, ['displayName']),
  tool('update_baby_profile', 'Update a baby profile', 'baby:write', WR,
    'Use when the user asks to change a baby profile name, date of birth, color or tracking switch. Updates only the given fields of the profile id from list_baby_profiles, in the token family, and returns {item} updated.',
    { id: idProp('Baby profile'), ...babyProfileFields, ...idem }, ['id']),
  tool('delete_baby_profile', 'Delete a baby profile', 'baby:write', DEL,
    'Use only when the user explicitly asks to delete a baby profile and its tracking history. Permanently deletes the profile id from list_baby_profiles in the token family and returns {item} with the result. Confirm carefully before calling.',
    { id: idProp('Baby profile'), ...idem }, ['id']),
  listTool('list_baby_logs', 'List baby activity logs', 'baby:read',
    'Use when the user asks about recent feedings, sleep, diapers or notes for the baby, e.g. when the last feeding was. Returns token-family baby logs newest first as {items, nextCursor, hasMore}; optionally filter by babyProfileId.',
    { babyProfileId: str('Optional baby profile id from list_baby_profiles to filter logs.') }),
  tool('create_baby_log', 'Log baby activity', 'baby:write', WR,
    'Use when the user reports a feeding, sleep, diaper change or note for the baby and asks to record it. Adds the log to the token family only and returns {item} with the created log including its id. Confirm type and time first.',
    { ...babyLogFields, babyProfileId: str('Optional baby profile id from list_baby_profiles; defaults to the family baby.'), ...idem }, ['type', 'occurredAt']),
  tool('update_baby_log', 'Update a baby log', 'baby:write', WR,
    'Use when the user asks to correct a baby log type, time, end time, note or details. Updates only the given fields of the log id from list_baby_logs, in the token family, and returns {item} updated.',
    { id: idProp('Baby log'), ...babyLogFields, ...idem }, ['id']),
  tool('delete_baby_log', 'Delete a baby log', 'baby:write', DEL,
    'Use only when the user explicitly asks to delete a specific baby activity log entry. Permanently deletes the log id from list_baby_logs in the token family and returns {item} with the result. Confirm with the user before calling.',
    { id: idProp('Baby log'), ...idem }, ['id']),
  // Family
  tool('get_family', 'Get family details', 'family:read', RO,
    'Use when the user asks about their family space: its name, default currency, locale, timezone or member count. Returns {item} with the token family details only; the family always comes from the token, never from arguments.',
    {}),
  tool('update_family', 'Update family details', 'family:write', WR,
    'Use when the family owner asks to rename the family space or change its default currency, locale or timezone. Owner-only in the token family; updates only the given fields and returns {item} updated. Confirm changes with the user first.',
    { name: str('Optional new family name.'), defaultCurrency: str('Optional default currency.', { enum: ['ILS', 'USD', 'EUR', 'GBP'] }),
      defaultLocale: str('Optional default locale.', { enum: ['he', 'en'] }), timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'), ...idem }),
  listTool('list_family_members', 'List family members', 'family:read',
    'Use when the user asks who is in the family, or when you need a member user id to assign a task or attribute an expense. Returns token-family members with roles as {items, nextCursor, hasMore} with cursor pagination.'),
  tool('get_categories', 'Get custom categories', 'family:read', RO,
    'Use when the user asks which custom categories the family defined for tasks, events or expenses, or before creating items with a category. Returns {item} with the token family custom categories grouped by kind.',
    {}),
  tool('add_custom_category', 'Add a custom category', 'family:write', WR,
    'Use when the user asks to add a new category for tasks, events or expenses in the family space. Adds it to the token family only and returns {item} with all custom categories grouped by kind. Confirm kind and name first.',
    { kind: str('Category kind.', { enum: ['task', 'event', 'expense'] }), name: str('Category name. Required, non-empty.'), ...idem }, ['kind', 'name']),
  listTool('list_invitations', 'List family invitations', 'family:read',
    'Use when the family owner asks who was invited to the family space and which invitations are still pending. Returns token-family invitations as {items, nextCursor, hasMore}; use ids with revoke_invitation.'),
  tool('create_invitation', 'Invite by email', 'family:write', WR,
    'Use when the family owner asks to invite a partner or family member by email to the family space. Owner-only; sends an invitation to that exact email for the token family and returns {item}. Confirm the email address with the user first.',
    { email: str('Email address to invite. Required; the invitation only works for this address.', { format: 'email' }),
      role: str('Optional role for the invited member.', { enum: ['OWNER', 'MEMBER'] }), ...idem }, ['email']),
  tool('create_qr_invitation', 'Create QR scan invitation', 'family:write', WR,
    'Use when the family owner wants a partner to join by scanning a QR code instead of email. Owner-only; creates a one-time 15-minute join code for the token family and returns {item} with the join link to show as QR.',
    { ...idem }),
  tool('revoke_invitation', 'Revoke a family invitation', 'family:write', DEL,
    'Use only when the family owner explicitly asks to cancel a pending invitation. Revokes the invitation id from list_invitations in the token family so its link stops working, and returns {item} with the result. Confirm before calling.',
    { id: idProp('Invitation'), ...idem }, ['id']),
  // Notifications
  listTool('list_notifications', 'List my notifications', 'notifications:read',
    'Use when the user asks what notifications they received in the family app, e.g. task assignments or expense alerts. Returns the token user notifications in their family newest first as {items, nextCursor, hasMore}.'),
  tool('unread_notifications_count', 'Unread notifications count', 'notifications:read', RO,
    'Use when the user asks how many unread notifications they have in the family app. Returns {item} with the unread count for the token user in their family only; pair with list_notifications to show them.',
    {}),
  tool('mark_notification_read', 'Mark notification as read', 'notifications:write', WR,
    'Use when the user says a specific notification was seen or asks to mark it read. Marks the notification id from list_notifications as read for the token user and returns {item} with the result.',
    { id: idProp('Notification'), ...idem }, ['id']),
  tool('mark_all_notifications_read', 'Mark all notifications as read', 'notifications:write',
    { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    'Use when the user asks to clear or mark all their family-app notifications as read at once. Marks every unread notification of the token user in their family as read and returns {item} with how many were updated.',
    { ...idem }),
  // Profile
  tool('get_profile', 'Get my profile', 'profile:read', RO,
    'Use when the user asks about their own account profile, display name, locale, timezone or notification preferences. Returns {item} with the token user profile only; never returns another member profile or credentials.',
    {}),
  tool('update_profile', 'Update my profile', 'profile:write', WR,
    'Use when the user asks to change their display name, preferred locale or timezone in the app. Updates only the given fields of the token user profile and returns {item} updated. Confirm the new values with the user before calling.',
    { displayName: str('Optional new display name.'), preferredLocale: str('Optional preferred locale.', { enum: ['he', 'en'] }),
      timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'), ...idem }),
  tool('update_preferences', 'Update my preferences', 'profile:write', WR,
    'Use when the user asks to change notification switches, preferred locale or timezone. Merges the given notificationPreferences switches into the token user settings (others keep their values) and returns {item} with the updated profile.',
    { preferredLocale: str('Optional preferred locale.', { enum: ['he', 'en'] }), timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'),
      notificationPreferences: { type: 'object', additionalProperties: false,
        description: 'Optional notification switches to merge; omitted switches keep their current value.',
        properties: {
          taskAssigned: bool('Notify when a task is assigned to me.'), taskDueSoon: bool('Notify before my tasks are due.'),
          eventReminder: bool('Notify before calendar events.'), dailyDigest: bool('Send the daily digest.'),
          expenseAdded: bool('Notify when an expense is added.'), babyLog: bool('Notify on baby activity logs.'),
          weeklySummary: bool('Send the weekly summary.'), monthlySummary: bool('Send the monthly summary.'),
        } }, ...idem }),
];

const DOCS = [
  { id: 'overview', title: 'Shlanu API and MCP overview', body: 'Shlanu is a free Hebrew/English family-management app. MCP Streamable HTTP: POST https://shlanu.com/mcp (alias /v1/mcp). Public questions: POST /ask. OpenAPI: https://shlanu.com/openapi.json. Docs: https://shlanu.com/developers. Family data requires OAuth 2.1 consent or a personal API token created by the owner in Settings.' },
  { id: 'authentication', title: 'Authentication and scopes', body: 'Shlanu runs a real OAuth 2.1 authorization server for the family MCP (POST https://shlanu.com/v1/mcp, alias /mcp): authorization code + PKCE S256, public clients, dynamic client registration (RFC 7591) and Client ID Metadata Documents, consent screen. Discovery: /.well-known/oauth-protected-resource (RFC 9728) points to the authorization server https://shlanu.com, whose metadata is at /.well-known/oauth-authorization-server (RFC 8414); endpoints /oauth/authorize, /oauth/token (authorization_code and rotating refresh_token, RFC 8707 resource=https://shlanu.com/mcp), /oauth/register, /oauth/revoke, /oauth/introspect, /oauth/userinfo. The auth.md service_auth claim ceremony is also supported (POST /agent/identity, user approves a code at /agent/claim). Alternatively a personal API token the owner creates in Settings (name + scopes, shown once, SHA-256 hash stored, revocable, expiry up to 365 days). Send either credential as Authorization: Bearer <token> to /mcp; it is bound to one user and one family. Scopes: tasks:read/write, calendar:read/write, shopping:read/write, budget:read/write, baby:read/write, family:read/write, notifications:read/write, profile:read/write (plus openid, profile, offline_access on the OAuth flow). 401 missing/invalid/expired/revoked, WWW-Authenticate points to /.well-known/oauth-protected-resource. 403 missing scope. Sandbox Bearer shlanu_sandbox_demo is read-only synthetic data (all read scopes, including budget:read). Policy: https://shlanu.com/auth.md' },
  { id: 'tools', title: 'MCP tools', body: `All ${MCP_TOOLS.length} family tools: ${MCP_TOOLS.map((t) => t.name).join(', ')}. They cover tasks, calendar (incl. Google sync), shopping, budget and expenses, baby tracking, family and invitations, notifications and profile. List tools: limit 1-100 default 50, opaque cursor, returns {items, nextCursor, hasMore}. Writes accept idempotencyKey. All tools return structuredContent matching outputSchema plus JSON text. Family comes from the token, never arguments. Account-security actions (password, account deletion, member removal/roles, leaving) are intentionally not exposed over MCP.` },
  { id: 'errors-rate-limits', title: 'Errors, rate limits, versioning', body: 'JSON-RPC errors; invalid tool arguments (unknown/missing/wrong type/enum/out-of-range/invalid cursor or date-time) return -32602 Invalid params. HTTP 401/403/429 where applicable. Rate limit 120 MCP requests/minute per token; X-RateLimit-Limit/Remaining/Reset headers, 429 carries Retry-After. Versioning /v1/ (canonical /v1/mcp, /mcp compatible alias). Deprecation: breaking changes under new /vN/; previous version kept at least 6 months with Deprecation/Sunset headers.' },
  { id: 'privacy', title: 'Privacy and family isolation', body: 'Token bound to one user and one family; scope-checked server-side, family-isolated. Never request another family data, extract cookies, or sign in for a user. Expense data is not sent to external AI. https://shlanu.com/privacy' },
];

export const DOCS_TOOLS: ToolDef[] = [
  { name: 'search_documentation', title: 'Search Shlanu documentation', scope: null, annotations: RO,
    description: 'Use when you need Shlanu developer documentation: API, MCP tools, authentication, scopes, errors, rate limits or privacy. Public documentation only, no token needed, never family data. Returns {items, nextCursor, hasMore}.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['query'], properties: { query: str('Search words, e.g. "authentication scopes". Required.'), ...paginationProps } },
    outputSchema: listOutput('Matching documentation sections with id, title and body.') },
  { name: 'get_documentation', title: 'Get a documentation section', scope: null, annotations: RO,
    description: 'Use after search_documentation to read one full documentation section by id: overview, authentication, tools, errors-rate-limits or privacy. Public content only, no token needed. Returns {item}.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: str('Documentation section id.', { enum: DOCS.map((d) => d.id) }) } },
    outputSchema: itemOutput('Documentation section with id, title and body.') },
  { name: 'explain_authentication', title: 'Explain Shlanu authentication', scope: null, annotations: RO,
    description: 'Use when asked how to authenticate to Shlanu, whether OAuth exists, or how tokens and scopes work. Returns {item}: OAuth 2.1, auth.md claim, and personal API tokens. Public content only, no token needed.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    outputSchema: itemOutput('Authentication explanation with id, title and body.') },
];

const SANDBOX_DATA: Record<string, unknown> = {
  list_tasks: [{ id: 'demo-task-1', title: 'לקנות חלב (דמו)', status: 'OPEN', priority: 'MEDIUM', dueAt: null }],
  get_task: { id: 'demo-task-1', title: 'לקנות חלב (דמו)', status: 'OPEN', priority: 'MEDIUM', dueAt: null },
  list_events: [{
    id: 'demo-event-1', title: 'ארוחת ערב משפחתית (דמו)',
    startsAt: new Date(Date.now() + 864e5).toISOString(),
    endsAt: new Date(Date.now() + 864e5 + 2 * 3600_000).toISOString(),
    isAllDay: false, location: null, syncedToGoogle: false,
  }],
  google_calendar_status: { connected: false, demo: true },
  list_shopping: [{ id: 'demo-item-1', name: 'חלב (דמו)', quantity: '1', isBought: false, boughtAt: null }],
  budget_summary: { monthlyExpenses: 0, budgetTotal: 0, remaining: 0, personalBudgets: [], demo: true },
  list_budgets: [{ id: 'demo-budget-1', name: 'מזון (דמו)', amount: 2500, currency: 'ILS' }],
  list_expenses: [{ id: 'demo-expense-1', amount: 42, category: 'מזון', description: 'קניות (דמו)' }],
  list_baby_profiles: [{ id: 'demo-baby-1', displayName: 'תינוק (דמו)' }],
  list_baby_logs: [{ id: 'demo-log-1', type: 'FEEDING', note: 'האכלה (דמו)' }],
  get_family: { id: 'demo-family', name: 'משפחת דמו', memberCount: 2 },
  list_family_members: [{ userId: 'demo-user-1', displayName: 'דמו', role: 'OWNER' }],
  get_categories: { task: [], event: [], expense: [] },
  list_invitations: [],
  list_notifications: [{ id: 'demo-notification-1', title: 'התראת דמו' }],
  unread_notifications_count: { count: 1, demo: true },
  get_profile: { displayName: 'משתמש דמו', preferredLocale: 'he', demo: true },
};

/** Cursor is base64url of a decimal offset; anything else is -32602. */
const decodeCursor = (args: Record<string, unknown>): number => {
  if (args.cursor === undefined) return 0;
  if (typeof args.cursor !== 'string' || !/^[A-Za-z0-9_-]+$/.test(args.cursor))
    throw new Error('Invalid cursor');
  const decoded = Buffer.from(args.cursor, 'base64url').toString('utf8');
  if (!/^(0|[1-9]\d*)$/.test(decoded)) throw new Error('Invalid cursor');
  const offset = Number(decoded);
  if (!Number.isSafeInteger(offset) || Buffer.from(String(offset)).toString('base64url') !== args.cursor)
    throw new Error('Invalid cursor');
  return offset;
};
const paginate = (items: unknown[], args: Record<string, unknown>) => {
  const limit = Math.min(100, Math.max(1, Number(args.limit) || 50));
  const offset = decodeCursor(args);
  const hasMore = offset + limit < items.length;
  const next = hasMore ? Buffer.from(String(offset + limit)).toString('base64url') : null;
  return { items: items.slice(offset, offset + limit), nextCursor: next, hasMore };
};
const structured = (value: Record<string, unknown>) => ({
  content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value,
});

type Schema = Record<string, unknown>;
/** Validate one value against its inputSchema fragment; error message or null. */
const validateValue = (key: string, schema: Schema, v: unknown): string | null => {
  const types = Array.isArray(schema.type) ? schema.type as string[] : [schema.type as string];
  if (v === null)
    return types.includes('null') && (!Array.isArray(schema.enum) || schema.enum.includes(null))
      ? null : `Invalid argument: ${key} must not be null`;
  if (Array.isArray(schema.enum) && !schema.enum.includes(v))
    return `Invalid argument: ${key} must be one of ${schema.enum.map(String).join(', ')}`;
  for (const type of types) {
    if (type === 'string' && typeof v !== 'string') return `Invalid argument: ${key} must be a string`;
    if (type === 'integer' && (typeof v !== 'number' || !Number.isInteger(v)))
      return `Invalid argument: ${key} must be an integer`;
    if (type === 'number' && (typeof v !== 'number' || !Number.isFinite(v)))
      return `Invalid argument: ${key} must be a number`;
    if (type === 'boolean' && typeof v !== 'boolean') return `Invalid argument: ${key} must be a boolean`;
    if (type === 'array') {
      if (!Array.isArray(v)) return `Invalid argument: ${key} must be an array`;
      if (typeof schema.minItems === 'number' && v.length < schema.minItems)
        return `Invalid argument: ${key} must have at least ${schema.minItems} items`;
      if (typeof schema.maxItems === 'number' && v.length > schema.maxItems)
        return `Invalid argument: ${key} must have at most ${schema.maxItems} items`;
      const itemSchema = schema.items as Schema | undefined;
      if (itemSchema) for (const item of v) {
        const bad = validateValue(key, itemSchema, item);
        if (bad) return bad;
      }
    }
    if (type === 'object') {
      if (typeof v !== 'object' || Array.isArray(v)) return `Invalid argument: ${key} must be an object`;
      const nested = (schema.properties ?? {}) as Record<string, Schema>;
      for (const [nk, nv] of Object.entries(v as Record<string, unknown>)) {
        if (schema.additionalProperties === false && !(nk in nested))
          return `Unknown argument: ${key}.${nk}`;
        if (nk in nested) {
          const bad = validateValue(`${key}.${nk}`, nested[nk], nv);
          if (bad) return bad;
        }
      }
    }
  }
  if (typeof v === 'number' && typeof schema.minimum === 'number' && v < schema.minimum)
    return `Invalid argument: ${key} must be >= ${schema.minimum}`;
  if (typeof v === 'number' && typeof schema.maximum === 'number' && v > schema.maximum)
    return `Invalid argument: ${key} must be <= ${schema.maximum}`;
  if (typeof v === 'string' && schema.format === 'date-time' && isNaN(new Date(v).getTime()))
    return `Invalid argument: ${key} must be an ISO 8601 date-time`;
  if (typeof v === 'string' && schema.format === 'date'
      && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(new Date(v).getTime())))
    return `Invalid argument: ${key} must be an ISO 8601 date`;
  if (typeof v === 'string' && schema.format === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
    return `Invalid argument: ${key} must be an email address`;
  return null;
};

/** Validate arguments against the tool inputSchema; error message or null. */
const validateArgs = (tool: ToolDef, args: Record<string, unknown>): string | null => {
  const props = (tool.inputSchema.properties ?? {}) as Record<string, Schema>;
  for (const k of Object.keys(args)) if (!(k in props)) return `Unknown argument: ${k}`;
  for (const r of (tool.inputSchema.required as string[] | undefined) ?? []) {
    const v = args[r];
    if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')
        || (Array.isArray(v) && v.length === 0))
      return `Missing required argument: ${r}`;
  }
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined) continue;
    const bad = validateValue(k, props[k], v);
    if (bad) return bad;
  }
  if ('cursor' in props && args.cursor !== undefined) {
    try { decodeCursor(args); } catch { return 'Invalid argument: cursor is not a valid pagination cursor'; }
  }
  const range = (a: unknown, b: unknown, label: string) =>
    typeof a === 'string' && typeof b === 'string' && new Date(b).getTime() < new Date(a).getTime()
      ? `Invalid argument: ${label}` : null;
  return range(args.start, args.end, 'end must not be before start')
    ?? range(args.startsAt, args.endsAt, 'endsAt must not be before startsAt');
};

export class RateLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  constructor(private readonly limit = 120, private readonly windowMs = 60_000) {}
  check(key: string, now = Date.now()) {
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) { entry = { count: 0, resetAt: now + this.windowMs }; this.hits.set(key, entry); }
    entry.count += 1;
    return { allowed: entry.count <= this.limit, limit: this.limit,
      remaining: Math.max(0, this.limit - entry.count), resetAt: entry.resetAt,
      retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
}

export const UI_RESOURCES = [
  { uri: 'ui://shlanu/tasks.html', name: 'Shlanu family tasks', mimeType: 'text/html;profile=mcp-app',
    description: 'Interactive family task list rendered in-agent; data comes from list_tasks with the user token.' },
  { uri: 'ui://shlanu/calendar.html', name: 'Shlanu family calendar', mimeType: 'text/html;profile=mcp-app',
    description: 'Interactive family calendar rendered in-agent; data comes from list_events with the user token.' },
];
const uiHtml = (title: string, tool: string) => `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>:root{color-scheme:light dark}body{font-family:system-ui;margin:16px;color:#1c2b26;background:#fff}h1{font-size:18px}.item{padding:8px 0;border-bottom:1px solid #e5e0d5}@media (prefers-color-scheme:dark){body{color:#e8f0ec;background:#14201b}.item{border-bottom-color:#2c3a34}}</style></head><body><h1>${title} — שלנו</h1><div id="list">טוען…</div><script>window.addEventListener('message',e=>{const d=e.data;const items=d&&d.params&&d.params.structuredContent&&d.params.structuredContent.items;if(Array.isArray(items)){const list=document.getElementById('list');list.replaceChildren();if(!items.length)list.textContent='אין פריטים';for(const i of items){const div=document.createElement('div');div.className='item';div.textContent=String(i.title||i.name||i.id||'');list.append(div);}}});</script><p>מקור: כלי ${tool} של Shlanu MCP, עם הטוקן האישי של המשתמש.</p></body></html>`;

@Injectable()
export class McpService {
  readonly rateLimiter = new RateLimiter();
  private readonly idempotent = new Map<string, { at: number; value: Record<string, unknown> }>();
  constructor(
    private readonly tokens: ApiTokensService,
    private readonly tasks: TasksService,
    private readonly shopping: ShoppingService,
    private readonly calendar: CalendarService,
    private readonly budget: BudgetService,
    private readonly baby: BabyService,
    private readonly families: FamiliesService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    private readonly googleCalendar: GoogleCalendarService,
  ) {}

  async handle(body: unknown, bearer: string | undefined, docsOnly = false): Promise<{ status: number; payload: unknown }> {
    const req = (body ?? {}) as { id?: unknown; method?: string; params?: Record<string, unknown> };
    const id = req.id ?? null;
    const reply = (result: unknown) => ({ status: 200, payload: { jsonrpc: '2.0', id, result } });
    const error = (code: number, message: string, status = 200) => ({ status, payload: { jsonrpc: '2.0', id, error: { code, message } } });
    const tools = docsOnly ? DOCS_TOOLS : MCP_TOOLS;
    if (req.method === 'initialize') return reply({
      protocolVersion: '2025-03-26', capabilities: docsOnly ? { tools: {} } : { tools: {}, resources: {} },
      serverInfo: { name: docsOnly ? 'shlanu-docs' : 'shlanu', title: docsOnly ? 'Shlanu Documentation' : 'Shlanu', version: '1.2.0' },
      instructions: docsOnly
        ? 'Shlanu documentation MCP: search_documentation first, then get_documentation by id; explain_authentication covers OAuth 2.1, personal API tokens and scopes. Public documentation only, no token and no family data. Product MCP for family tools: POST https://shlanu.com/v1/mcp. Full docs: https://shlanu.com/developers'
        : `Shlanu family tools (${MCP_TOOLS.length}): tasks, calendar, shopping, budget, baby, family, notifications and profile — read and write, scoped per token. Personal API token or OAuth 2.1 Bearer auth. Sandbox Bearer ${SANDBOX_TOKEN} read-only demo. Docs https://shlanu.com/developers`,
    });
    if (req.method === 'notifications/initialized' || req.method === 'ping') return reply({});
    if (req.method === 'tools/list') return reply({ tools: tools.map(({ scope: _s, ...t }) => t) });
    if (req.method === 'resources/list') return reply({ resources: docsOnly ? [] : UI_RESOURCES });
    if (req.method === 'resources/read') {
      const uri = String(req.params?.uri ?? '');
      const r = docsOnly ? undefined : UI_RESOURCES.find((x) => x.uri === uri);
      if (!r) return error(-32602, `Unknown resource: ${uri}`);
      const tool = uri.includes('calendar') ? 'list_events' : 'list_tasks';
      return reply({ contents: [{ uri, mimeType: r.mimeType, text: uiHtml(r.name, tool) }] });
    }
    if (req.method !== 'tools/call') return error(-32601, `Method not found: ${req.method ?? ''}`);
    const name = String(req.params?.name ?? '');
    const rawArgs = req.params?.arguments ?? {};
    if (typeof rawArgs !== 'object' || rawArgs === null || Array.isArray(rawArgs))
      return error(-32602, 'Invalid params: arguments must be an object');
    const args = rawArgs as Record<string, unknown>;
    const tool = tools.find((t) => t.name === name);
    if (!tool) return error(-32602, `Unknown tool: ${name}`);
    const invalid = validateArgs(tool, args);
    if (invalid) return error(-32602, invalid);
    const fail = (e: unknown) => reply({ content: [{ type: 'text', text: e instanceof Error ? e.message : 'Failed' }], isError: true });
    if (docsOnly) { try { return reply(structured(this.callDocs(name, args))); } catch (e) { return fail(e); } }
    if (bearer === SANDBOX_TOKEN) {
      if (!tool.scope || !SANDBOX_SCOPES.includes(tool.scope))
        return error(-32001, 'Sandbox token is read-only demo data. Create a personal token for write access.', 403);
      return reply(structured(this.wrap(name, SANDBOX_DATA[name] ?? [], args)));
    }
    const principal = await this.tokens.authenticate(bearer);
    if (!principal) return error(-32001, 'Unauthorized: a valid personal API token is required (Bearer).', 401);
    if (!tool.scope || !principal.scopes.includes(tool.scope))
      return error(-32001, `Forbidden: token is missing scope ${tool.scope}.`, 403);
    const idemKey = typeof args.idempotencyKey === 'string' && args.idempotencyKey
      ? `${principal.tokenId}:${name}:${args.idempotencyKey}` : null;
    if (idemKey) {
      const hit = this.idempotent.get(idemKey);
      if (hit && Date.now() - hit.at < 24 * 3600_000) return reply(structured(hit.value));
    }
    try {
      const value = this.wrap(name, await this.call(name, args, principal), args);
      if (idemKey) this.idempotent.set(idemKey, { at: Date.now(), value });
      return reply(structured(value));
    }
    catch (e) { return fail(e); }
  }

  private wrap(name: string, raw: unknown, args: Record<string, unknown>): Record<string, unknown> {
    // Services return either a plain array, a Page {data, hasMore} already
    // sliced by the service, or a {data} envelope. Normalize all three —
    // including budget_summary, whose {data} must not nest under summary.
    const envelope = (raw && typeof raw === 'object' && !Array.isArray(raw))
      ? raw as { data?: unknown; hasMore?: unknown } : null;
    if (name === 'budget_summary') {
      const summary = envelope && 'data' in envelope ? envelope.data : raw;
      return { summary: (summary ?? {}) as Record<string, unknown> };
    }
    if (name.startsWith('list_')) {
      if (Array.isArray(raw)) return paginate(raw, args);
      if (envelope && Array.isArray(envelope.data)) {
        if (typeof envelope.hasMore === 'boolean') {
          const offset = decodeCursor(args);
          const hasMore = envelope.hasMore;
          return { items: envelope.data, hasMore,
            nextCursor: hasMore ? Buffer.from(String(offset + envelope.data.length)).toString('base64url') : null };
        }
        return paginate(envelope.data, args);
      }
      return paginate([], args);
    }
    const item = envelope && 'data' in envelope ? envelope.data : raw;
    return { item: (item ?? {}) as Record<string, unknown> };
  }
  private callDocs(name: string, args: Record<string, unknown>): Record<string, unknown> {
    if (name === 'explain_authentication') return { item: DOCS[1] };
    if (name === 'get_documentation') {
      const doc = DOCS.find((d) => d.id === String(args.id));
      if (!doc) throw new Error(`Unknown documentation id: ${String(args.id)}`);
      return { item: doc };
    }
    const words = String(args.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const m = DOCS.filter((d) => words.some((w) => `${d.id} ${d.title} ${d.body}`.toLowerCase().includes(w)));
    return paginate(m.length ? m : DOCS, args);
  }
  private async call(name: string, args: Record<string, unknown>, p: TokenPrincipal): Promise<unknown> {
    const { idempotencyKey: _idem, id, limit, cursor: _cursor, ...dto } = args;
    const page = { limit: Math.min(100, Math.max(1, Number(limit) || 50)), offset: decodeCursor(args) };
    const itemId = String(id ?? '');
    switch (name) {
      case 'list_tasks': return this.tasks.getFamilyTasks(p.familyId, {
        status: args.status === 'completed' ? 'completed' : args.status === 'open' ? 'open' : undefined,
        ...page } as never);
      case 'get_task': return this.tasks.getTask(p.familyId, itemId);
      case 'create_task': return this.tasks.createTask(p.familyId, p.userId, dto as never);
      case 'update_task': return this.tasks.updateTask(p.familyId, p.userId, itemId, dto as never);
      case 'complete_task': return this.tasks.updateTask(p.familyId, p.userId, itemId, { status: 'COMPLETED' } as never);
      case 'delete_task': return this.tasks.deleteTask(p.familyId, itemId);
      case 'bulk_delete_tasks': return this.tasks.bulkDeleteTasks(p.familyId, { ids: args.ids } as never);
      case 'list_events': {
        const start = args.start ? new Date(String(args.start)) : new Date();
        const end = args.end ? new Date(String(args.end)) : new Date(Date.now() + 7 * 864e5);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) throw new Error('Invalid start/end date-time');
        return this.calendar.getEvents(p.familyId, start, end);
      }
      case 'create_event': return this.calendar.createEvent(p.familyId, p.userId, dto as never);
      case 'update_event': return this.calendar.updateEvent(p.familyId, itemId, dto as never);
      case 'delete_event': return this.calendar.deleteEvent(p.familyId, itemId);
      case 'google_calendar_status': return this.googleCalendar.getStatus(p.familyId, p.userId);
      case 'sync_google_calendar': return (await this.googleCalendar.syncNow(p.familyId, p.userId)).data;
      case 'list_shopping': return this.shopping.getFamilyItems(p.familyId);
      case 'add_shopping_item': return this.shopping.createItem(p.familyId, p.userId, dto as never);
      case 'update_shopping_item': return this.shopping.updateItem(p.familyId, itemId, dto as never);
      case 'delete_shopping_item': return this.shopping.deleteItem(p.familyId, itemId);
      case 'clear_bought_shopping': return this.shopping.clearBoughtItems(p.familyId);
      case 'budget_summary': return this.budget.getSummary(p.familyId);
      case 'list_budgets': return this.budget.getBudgets(p.familyId);
      case 'create_budget': return this.budget.createBudget(p.familyId, dto as never);
      case 'update_budget': return this.budget.updateBudget(p.familyId, itemId, dto as never);
      case 'delete_budget': return this.budget.deleteBudget(p.familyId, itemId);
      case 'list_expenses': return this.budget.getExpenses(p.familyId, page);
      case 'create_expense': return this.budget.createExpense(p.familyId, p.userId, dto as never);
      case 'update_expense': return this.budget.updateExpense(p.familyId, itemId, dto as never);
      case 'delete_expense': return this.budget.deleteExpense(p.familyId, itemId);
      case 'update_budget_cycle': return this.budget.updateCycle(p.familyId, p.userId, Number(args.budgetStartDay));
      case 'list_baby_profiles': return this.baby.listProfiles(p.familyId);
      case 'create_baby_profile': return this.baby.createProfile(p.familyId, dto as never);
      case 'update_baby_profile': return this.baby.updateProfile(p.familyId, itemId, dto as never);
      case 'delete_baby_profile': return this.baby.deleteProfile(p.familyId, itemId);
      case 'list_baby_logs': return this.baby.getLogs(p.familyId, page,
        args.babyProfileId ? String(args.babyProfileId) : undefined);
      case 'create_baby_log': return this.baby.createLog(p.familyId, p.userId, dto as never);
      case 'update_baby_log': return this.baby.updateLog(p.familyId, itemId, dto as never);
      case 'delete_baby_log': return this.baby.deleteLog(p.familyId, itemId);
      case 'get_family': return this.families.getCurrentFamily(p.familyId);
      case 'update_family': return this.families.updateCurrentFamily(p.familyId, p.userId, dto as never);
      case 'list_family_members': return this.families.getMembers(p.familyId, p.userId);
      case 'get_categories': return this.families.getCustomCategories(p.familyId);
      case 'add_custom_category': return this.families.addCustomCategory(
        p.familyId, args.kind as never, String(args.name ?? ''));
      case 'list_invitations': return this.families.getInvitations(p.familyId);
      case 'create_invitation': return this.families.createInvitation(p.familyId, p.userId, dto as never);
      case 'create_qr_invitation': return this.families.createQrInvitation(p.familyId, p.userId);
      case 'revoke_invitation': return this.families.revokeInvitation(p.familyId, p.userId, itemId);
      case 'list_notifications': return this.notifications.getNotifications(p.familyId, p.userId, page);
      case 'unread_notifications_count': return this.notifications.getUnreadCount(p.familyId, p.userId);
      case 'mark_notification_read': return this.notifications.markAsRead(p.familyId, p.userId, itemId);
      case 'mark_all_notifications_read': return this.notifications.markAllAsRead(p.familyId, p.userId);
      case 'get_profile': return this.settings.getProfile(p.userId);
      case 'update_profile': return this.settings.updateProfile(p.userId, dto as never);
      case 'update_preferences': return this.settings.updatePreferences(p.userId, dto as never);
      default: throw new Error(`Unknown tool: ${name}`);
    }
  }
}
