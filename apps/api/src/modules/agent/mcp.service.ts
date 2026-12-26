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
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean };
  _meta?: Record<string, unknown>;
}
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WR = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const UPD = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const DEL = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false };
const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: 'string', description, ...extra });
const num = (description: string, extra: Record<string, unknown> = {}) => ({ type: 'number', description, ...extra });
const bool = (description: string) => ({ type: 'boolean', description });
const idProp = (what: string) => str(`${what} id from its list tool; never guess.`);
const idem = { idempotencyKey: str('Optional idempotency key for safe retries.') };
const paginationProps = {
  limit: { type: 'integer', minimum: 1, maximum: 100, default: 50, description: 'Max items, 1-100 (default 50).' },
  cursor: str('nextCursor from prior page; omit first.'),
};
const listOutput = (itemDescription: string) => ({
  type: 'object', additionalProperties: false, required: ['items', 'nextCursor', 'hasMore'],
  properties: {
    items: { type: 'array', description: itemDescription, items: { type: 'object', additionalProperties: true } },
    nextCursor: { type: ['string', 'null'], description: 'Next cursor or null.' },
    hasMore: { type: 'boolean', description: 'More pages exist.' },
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
  outputSchema: Record<string, unknown> = itemOutput('Result object with id.'),
  _meta?: Record<string, unknown>,
): ToolDef => ({
  name, title, scope, annotations, description, outputSchema, ...(_meta ? { _meta } : {}),
  inputSchema: { type: 'object', additionalProperties: false, properties, ...(required.length ? { required } : {}) },
});
const listTool = (
  name: string, title: string, scope: AgentScope, description: string,
  properties: Props = {}, _meta?: Record<string, unknown>,
) => tool(name, title, scope, RO, description, { ...properties, ...paginationProps }, [],
  listOutput('Family items with id.'), _meta);

const taskFields: Props = {
  title: str('Task title in plain language.'),
  description: str('Optional task details.'),
  priority: str('Optional priority.', { enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] }),
  category: str('Optional category name, e.g. home.'),
  dueAt: str('Optional due date-time, ISO 8601.', { format: 'date-time' }),
  assigneeUserId: str('Optional assignee user id from list_family_members.'),
};
const eventFields: Props = {
  title: str('Event title in plain language.'),
  description: str('Optional event details.'),
  startsAt: str('Start, ISO 8601 date-time.', { format: 'date-time' }),
  endsAt: str('End, ISO 8601, after startsAt.', { format: 'date-time' }),
  isAllDay: bool('Optional: true for an all-day event.'),
  timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'),
  location: str('Optional location text.'),
  category: str('Optional category name, e.g. family.'),
  reminderMinutesBefore: { type: ['integer', 'null'], enum: [15, 60, 1440, null], description: 'Optional reminder minutes before: 15, 60, 1440; null disables.' },
};
const budgetFields: Props = {
  name: str('Budget name, 1-60 characters.'),
  amount: num('Budget amount, zero or more.'),
  currency: str('Optional currency code.', { enum: ['ILS', 'USD', 'EUR', 'GBP'] }),
  period: str('Optional budget period.', { enum: ['MONTHLY', 'YEARLY'] }),
  memberUserId: str('Optional owner member user id; omit for shared budget.'),
};
const expenseFields: Props = {
  amount: num('Expense amount as a number, e.g. 120.5.'),
  currency: str('Optional currency; defaults to family currency.', { enum: ['ILS', 'USD', 'EUR', 'GBP'] }),
  category: str('Expense category, e.g. food.'),
  description: str('Optional: what was bought.'),
  occurredAt: str('When it happened, ISO 8601 date-time.', { format: 'date-time' }),
  spentByUserId: str('Optional payer user id from list_family_members.'),
};
const babyProfileFields: Props = {
  displayName: str('Baby display name, 1-60 characters.'),
  dateOfBirth: str('Optional date of birth, ISO 8601 date.', { format: 'date' }),
  color: str('Optional color name from app palette.'),
  trackingEnabled: bool('Optional: baby tracking on/off.'),
};
const babyLogFields: Props = {
  type: str('Log type.', { enum: ['FEEDING', 'SLEEP', 'DIAPER', 'NOTE'] }),
  occurredAt: str('When it happened, ISO 8601 date-time.', { format: 'date-time' }),
  endedAt: str('Optional end time, ISO 8601 date-time.', { format: 'date-time' }),
  note: str('Optional free-text note.'),
  details: { type: 'object', additionalProperties: true, description: 'Optional structured details, e.g. {"amount":120,"unit":"ml"}.' },
};

export const MCP_TOOLS: ToolDef[] = [
  // Tasks
  listTool('list_tasks', 'List family tasks', 'tasks:read',
    'List family tasks, newest first, open and/or completed. Returns {items, nextCursor, hasMore}; token family only.',
    { status: str('open, completed, or omit for all.', { enum: ['open', 'completed'] }) },
    { ui: { resourceUri: 'ui://shlanu/tasks.html' } }),
  tool('get_task', 'Get one family task', 'tasks:read', RO,
    'Get one task by id from list_tasks; never guess ids. Returns {item} with the full task.',
    { id: idProp('Task') }, ['id']),
  tool('create_task', 'Create a family task', 'tasks:write', WR,
    'Add a family task. Confirm the title first. Returns {item} with the created task and its id.',
    { ...taskFields, ...idem }, ['title']),
  tool('update_task', 'Update a family task', 'tasks:write', UPD,
    'Change fields (title, details, priority, category, due date, assignee, status) of a task id from list_tasks. Returns {item}.',
    { id: idProp('Task'), ...taskFields, status: str('Optional new status.', { enum: ['OPEN', 'IN_PROGRESS', 'COMPLETED'] }), ...idem }, ['id']),
  tool('complete_task', 'Complete a family task', 'tasks:write', UPD,
    'Mark a specific task done by id from list_tasks; never guess ids. Returns {item}.',
    { id: idProp('Task'), ...idem }, ['id']),
  tool('delete_task', 'Delete a family task', 'tasks:write', DEL,
    'Permanently delete one task by id from list_tasks. Explicit request only; confirm first, cannot be undone. Returns {item}.',
    { id: idProp('Task'), ...idem }, ['id']),
  tool('bulk_delete_tasks', 'Delete several family tasks', 'tasks:write', DEL,
    'Permanently delete up to 100 tasks by ids from list_tasks. Explicit request only; confirm the list first. Returns {item} with deleted count.',
    { ids: { type: 'array', items: { type: 'string', description: 'Task id from list_tasks.' }, minItems: 1, maxItems: 100, description: 'Task ids from list_tasks, 1-100.' }, ...idem }, ['ids']),
  // Calendar
  listTool('list_events', 'List family calendar events', 'calendar:read',
    'List family calendar events in a range (default next 7 days). Returns {items, nextCursor, hasMore}.',
    { start: str('Range start, ISO 8601. Default now.', { format: 'date-time' }),
      end: str('Range end, ISO 8601. Default +7 days.', { format: 'date-time' }) },
    { ui: { resourceUri: 'ui://shlanu/calendar.html' } }),
  tool('create_event', 'Create a calendar event', 'calendar:write', WR,
    'Add a calendar event. Confirm title and times first. Returns {item} with the created event and id.',
    { ...eventFields, ...idem }, ['title', 'startsAt', 'endsAt']),
  tool('update_event', 'Update a calendar event', 'calendar:write', UPD,
    'Move or change an event by id from list_events; only given fields change. Confirm new times first. Returns {item}.',
    { id: idProp('Event'), ...eventFields, ...idem }, ['id']),
  tool('delete_event', 'Delete a calendar event', 'calendar:write', DEL,
    'Permanently delete/cancel one event by id from list_events. Explicit request only; confirm first. Returns {item}.',
    { id: idProp('Event'), ...idem }, ['id']),
  tool('google_calendar_status', 'Google Calendar connection status', 'calendar:read', RO,
    'Check if Google Calendar is connected and when it last synced. Returns {item}; connecting happens in the app.',
    {}),
  tool('sync_google_calendar', 'Sync Google Calendar now', 'calendar:write',
    { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    'Sync now with the connected Google Calendar instead of waiting for periodic sync. Returns {item} with the result.',
    { ...idem }),
  // Shopping
  listTool('list_shopping', 'List shared shopping items', 'shopping:read',
    'List shared shopping items and what still needs buying. Returns {items, nextCursor, hasMore}.'),
  tool('add_shopping_item', 'Add a shopping item', 'shopping:write', WR,
    'Add an item to the shared shopping list. Confirm the name first. Returns {item} created.',
    { name: str('Item name, e.g. milk.'), quantity: str('Optional quantity text, e.g. "2".'), ...idem }, ['name']),
  tool('update_shopping_item', 'Update a shopping item', 'shopping:write', UPD,
    'Rename, requantity, or mark bought (isBought=true) a shopping item id from list_shopping. Returns {item}.',
    { id: idProp('Shopping item'), name: str('Optional new item name.'), quantity: str('Optional new quantity as free text.'), isBought: bool('Optional: true=bought, false=back on list.'), ...idem }, ['id']),
  tool('delete_shopping_item', 'Delete a shopping item', 'shopping:write', DEL,
    'Permanently remove one shopping item by id from list_shopping. Explicit request only; confirm first. Returns {item}.',
    { id: idProp('Shopping item'), ...idem }, ['id']),
  tool('clear_bought_shopping', 'Clear bought shopping items', 'shopping:write',
    { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    'Permanently delete all bought shopping items. Confirm first. Returns {item} with how many were cleared.',
    { ...idem }),
  // Budget
  tool('budget_summary', 'Household budget summary', 'budget:read', RO,
    'Household budget overview: current-cycle totals by category and member. Returns {summary}.',
    {}, [], { type: 'object', additionalProperties: false, required: ['summary'],
      properties: { summary: { type: 'object', additionalProperties: true, description: 'Cycle totals by category/member.' } } }),
  listTool('list_budgets', 'List family budgets', 'budget:read',
    'List family budgets with amounts, periods and owners; ids feed update/delete_budget. Returns {items, nextCursor, hasMore}.'),
  tool('create_budget', 'Create a family budget', 'budget:write', WR,
    'Create a household budget (optionally for one member). Confirm name and amount first. Returns {item} with id.',
    { ...budgetFields, ...idem }, ['name', 'amount']),
  tool('update_budget', 'Update a family budget', 'budget:write', UPD,
    'Change name, amount, currency, period or owner of a budget id from list_budgets; only given fields. Returns {item}.',
    { id: idProp('Budget'), ...budgetFields, ...idem }, ['id']),
  tool('delete_budget', 'Delete a family budget', 'budget:write', DEL,
    'Permanently delete one budget by id from list_budgets; expenses stay. Explicit request only; confirm first. Returns {item}.',
    { id: idProp('Budget'), ...idem }, ['id']),
  listTool('list_expenses', 'List family expenses', 'budget:read',
    'List family expenses, newest first, e.g. recent purchases by category/member. Returns {items, nextCursor, hasMore}.'),
  tool('create_expense', 'Add a family expense', 'budget:write', WR,
    'Record a household expense. Confirm amount, category and date first. Returns {item} with the created expense and id.',
    { ...expenseFields, ...idem }, ['amount', 'category', 'occurredAt']),
  tool('update_expense', 'Update a family expense', 'budget:write', UPD,
    'Correct amount, category, description, date or payer of an expense id from list_expenses; only given fields. Returns {item}.',
    { id: idProp('Expense'), ...expenseFields, ...idem }, ['id']),
  tool('delete_expense', 'Delete a family expense', 'budget:write', DEL,
    'Permanently delete one expense by id from list_expenses. Explicit request only; confirm first, cannot be undone. Returns {item}.',
    { id: idProp('Expense'), ...idem }, ['id']),
  tool('update_budget_cycle', 'Set budget cycle start day', 'budget:write', UPD,
    'Set the day of month (1-28) the budget cycle starts, e.g. salary day. Confirm first. Returns {item}.',
    { budgetStartDay: { type: 'integer', minimum: 1, maximum: 28, description: 'Cycle start day, 1-28.' }, ...idem }, ['budgetStartDay']),
  // Baby
  listTool('list_baby_profiles', 'List baby profiles', 'baby:read',
    'List tracked baby profiles; get a profile id before logging activity. Returns {items, nextCursor, hasMore}.'),
  tool('create_baby_profile', 'Create a baby profile', 'baby:write', WR,
    'Start tracking a baby: create a profile. Confirm the name first. Returns {item} with the profile and id.',
    { ...babyProfileFields, ...idem }, ['displayName']),
  tool('update_baby_profile', 'Update a baby profile', 'baby:write', UPD,
    'Change name, birth date, color or tracking of a baby profile id from list_baby_profiles; only given fields. Returns {item}.',
    { id: idProp('Baby profile'), ...babyProfileFields, ...idem }, ['id']),
  tool('delete_baby_profile', 'Delete a baby profile', 'baby:write', DEL,
    'Permanently delete a baby profile and its history by id from list_baby_profiles. Explicit request only; confirm carefully. Returns {item}.',
    { id: idProp('Baby profile'), ...idem }, ['id']),
  listTool('list_baby_logs', 'List baby activity logs', 'baby:read',
    'List baby logs (feeding, sleep, diaper, note), newest first; optional babyProfileId filter. Returns {items, nextCursor, hasMore}.',
    { babyProfileId: str('Optional baby profile id filter.') }),
  tool('create_baby_log', 'Log baby activity', 'baby:write', WR,
    'Record a feeding, sleep, diaper or note for the baby. Confirm type and time first. Returns {item} with id.',
    { ...babyLogFields, babyProfileId: str('Optional baby profile id; defaults to family baby.'), ...idem }, ['type', 'occurredAt']),
  tool('update_baby_log', 'Update a baby log', 'baby:write', UPD,
    'Correct type, time, end time, note or details of a baby log id from list_baby_logs; only given fields. Returns {item}.',
    { id: idProp('Baby log'), ...babyLogFields, ...idem }, ['id']),
  tool('delete_baby_log', 'Delete a baby log', 'baby:write', DEL,
    'Permanently delete one baby log by id from list_baby_logs. Explicit request only; confirm first. Returns {item}.',
    { id: idProp('Baby log'), ...idem }, ['id']),
  // Family
  tool('get_family', 'Get family details', 'family:read', RO,
    'Get the token family details: name, currency, locale, timezone, member count. Family comes from the token. Returns {item}.',
    {}),
  tool('update_family', 'Update family details', 'family:write', UPD,
    'Owner-only: rename the family or change currency, locale, timezone; only given fields. Confirm first. Returns {item}.',
    { name: str('Optional new family name.'), defaultCurrency: str('Optional default currency.', { enum: ['ILS', 'USD', 'EUR', 'GBP'] }),
      defaultLocale: str('Optional default locale.', { enum: ['he', 'en'] }), timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'), ...idem }),
  listTool('list_family_members', 'List family members', 'family:read',
    'List family members and roles; get user ids for assigning tasks or expenses. Returns {items, nextCursor, hasMore}.'),
  tool('get_categories', 'Get custom categories', 'family:read', RO,
    'Get custom categories for tasks, events and expenses, grouped by kind. Returns {item}.',
    {}),
  tool('add_custom_category', 'Add a custom category', 'family:write', UPD,
    'Add a category for tasks, events or expenses. Confirm kind and name first. Returns {item} with all categories by kind.',
    { kind: str('Category kind.', { enum: ['task', 'event', 'expense'] }), name: str('Category name.'), ...idem }, ['kind', 'name']),
  listTool('list_invitations', 'List family invitations', 'family:read',
    'Owner view: list family invitations and which are pending; ids feed revoke_invitation. Returns {items, nextCursor, hasMore}.'),
  tool('create_invitation', 'Invite by email', 'family:write',
    { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    'Owner-only: email an invitation to join the family to that exact address. Confirm the email first. Returns {item}.',
    { email: str('Email to invite; invite works only for it.', { format: 'email' }),
      role: str('Optional role for the invited member.', { enum: ['OWNER', 'MEMBER'] }), ...idem }, ['email']),
  tool('create_qr_invitation', 'Create QR scan invitation', 'family:write', DEL,
    'Owner-only: create a one-time 15-minute QR join code (revokes prior pending QR codes). Returns {item} with join link.',
    { ...idem }),
  tool('revoke_invitation', 'Revoke a family invitation', 'family:write', DEL,
    'Owner-only: cancel a pending invitation by id from list_invitations so its link stops working. Confirm first. Returns {item}.',
    { id: idProp('Invitation'), ...idem }, ['id']),
  // Notifications
  listTool('list_notifications', 'List my notifications', 'notifications:read',
    'List my notifications (task assignments, expense alerts), newest first. Returns {items, nextCursor, hasMore}.'),
  tool('unread_notifications_count', 'Unread notifications count', 'notifications:read', RO,
    'Count my unread notifications. Returns {item}; pair with list_notifications to show them.',
    {}),
  tool('mark_notification_read', 'Mark notification as read', 'notifications:write', UPD,
    'Mark one of my notifications as read, by id from list_notifications. Returns {item}.',
    { id: idProp('Notification'), ...idem }, ['id']),
  tool('mark_all_notifications_read', 'Mark all notifications as read', 'notifications:write', UPD,
    'Mark all my unread notifications as read at once. Returns {item} with how many were updated.',
    { ...idem }),
  // Profile
  tool('get_profile', 'Get my profile', 'profile:read', RO,
    'Get my profile: display name, locale, timezone, notification preferences. Token user only. Returns {item}.',
    {}),
  tool('update_profile', 'Update my profile', 'profile:write', UPD,
    'Change my display name, locale or timezone; only given fields. Confirm new values first. Returns {item}.',
    { displayName: str('Optional new display name.'), preferredLocale: str('Optional preferred locale.', { enum: ['he', 'en'] }),
      timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'), ...idem }),
  tool('update_preferences', 'Update my preferences', 'profile:write', UPD,
    'Change notification switches (merged; omitted keep values), locale or timezone. Returns {item} with updated profile.',
    { preferredLocale: str('Optional preferred locale.', { enum: ['he', 'en'] }), timezone: str('Optional IANA timezone, e.g. Asia/Jerusalem.'),
      notificationPreferences: { type: 'object', additionalProperties: false,
        description: 'Optional switches to merge; omitted keep values.',
        properties: {
          taskAssigned: bool('Notify when a task is assigned to me.'), taskDueSoon: bool('Notify before my tasks are due.'),
          eventReminder: bool('Notify before calendar events.'), dailyDigest: bool('Send the daily digest.'),
          expenseAdded: bool('Notify when an expense is added.'), babyLog: bool('Notify on baby activity logs.'),
          weeklySummary: bool('Send the weekly summary.'), monthlySummary: bool('Send the monthly summary.'),
        } }, ...idem }),
];

const DOCS = [
  { id: 'overview', title: 'Shlanu API and MCP overview', body: 'Shlanu is a free Hebrew/English family-management app. MCP Streamable HTTP: POST https://shlanu.com/mcp (alias /v1/mcp). Public questions: POST /ask. OpenAPI: https://shlanu.com/openapi.json. Docs: https://shlanu.com/developers. Family data requires OAuth 2.1 consent or a personal API token created by the owner in Settings.' },
  { id: 'authentication', title: 'Authentication and scopes', body: 'Shlanu runs a real OAuth 2.1 authorization server for the family MCP (POST https://shlanu.com/v1/mcp, alias /mcp): authorization code + PKCE S256, public clients, dynamic client registration (RFC 7591) and Client ID Metadata Documents, consent screen. Discovery: /.well-known/oauth-protected-resource/v1/mcp for /v1/mcp and /.well-known/oauth-protected-resource/mcp for /mcp (RFC 9728) point to the authorization server https://shlanu.com, whose metadata is at /.well-known/oauth-authorization-server (RFC 8414); endpoints /oauth/authorize, /oauth/token (authorization_code and rotating refresh_token, RFC 8707 resource=https://shlanu.com/mcp), /oauth/register, /oauth/revoke, /oauth/introspect, /oauth/userinfo. The auth.md service_auth claim ceremony is also supported (POST /agent/identity, user approves a code at /agent/claim). Alternatively a personal API token the owner creates in Settings (name + scopes, shown once, SHA-256 hash stored, revocable, expiry up to 365 days). Send either credential as Authorization: Bearer <token> to /mcp; it is bound to one user and one family. Scopes: tasks:read/write, calendar:read/write, shopping:read/write, budget:read/write, baby:read/write, family:read/write, notifications:read/write, profile:read/write (plus openid, profile, offline_access on the OAuth flow). 401 missing/invalid/expired/revoked, WWW-Authenticate resource_metadata points to the protected-resource document for the exact MCP path called. 403 missing scope. Sandbox Bearer shlanu_sandbox_demo is read-only synthetic data (all read scopes, including budget:read). Policy: https://shlanu.com/auth.md' },
  { id: 'tools', title: 'MCP tools', body: `All ${MCP_TOOLS.length} family tools: ${MCP_TOOLS.map((t) => t.name).join(', ')}. They cover tasks, calendar (incl. Google sync), shopping, budget and expenses, baby tracking, family and invitations, notifications and profile. List tools: limit 1-100 default 50, opaque cursor, returns {items, nextCursor, hasMore}. Writes accept idempotencyKey. All tools return structuredContent matching outputSchema plus JSON text. Family comes from the token, never arguments. Account-security actions (password, account deletion, member removal/roles, leaving) are intentionally not exposed over MCP.` },
  { id: 'errors-rate-limits', title: 'Errors, rate limits, versioning', body: 'JSON-RPC errors; invalid tool arguments (unknown/missing/wrong type/enum/out-of-range/invalid cursor or date-time) return -32602 Invalid params. HTTP 401/403/429 where applicable. Rate limit 120 MCP requests/minute per token; X-RateLimit-Limit/Remaining/Reset headers, 429 carries Retry-After. Versioning /v1/ (canonical /v1/mcp, /mcp compatible alias). Deprecation: breaking changes under new /vN/; previous version kept at least 6 months with Deprecation/Sunset headers.' },
  { id: 'privacy', title: 'Privacy and family isolation', body: 'Token bound to one user and one family; scope-checked server-side, family-isolated. Never request another family data, extract cookies, or sign in for a user. Expense data is not sent to external AI. https://shlanu.com/privacy' },
];

export const DOCS_TOOLS: ToolDef[] = [
  { name: 'search_documentation', title: 'Search Shlanu documentation', scope: null, annotations: RO,
    description: 'Search public Shlanu docs: API, MCP tools, auth, scopes, errors, rate limits, privacy. No token, no family data. Returns {items, nextCursor, hasMore}.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['query'], properties: { query: str('Search words, e.g. "authentication scopes".'), ...paginationProps } },
    outputSchema: listOutput('Matching docs sections.') },
  { name: 'get_documentation', title: 'Get a documentation section', scope: null, annotations: RO,
    description: 'Read one docs section by id: overview, authentication, tools, errors-rate-limits, privacy. Public, no token. Returns {item}.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: str('Documentation section id.', { enum: DOCS.map((d) => d.id) }) } },
    outputSchema: itemOutput('Docs section.') },
  { name: 'explain_authentication', title: 'Explain Shlanu authentication', scope: null, annotations: RO,
    description: 'How to authenticate: OAuth 2.1, auth.md claim, personal API tokens and scopes. Public, no token. Returns {item}.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    outputSchema: itemOutput('Auth explanation.') },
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
