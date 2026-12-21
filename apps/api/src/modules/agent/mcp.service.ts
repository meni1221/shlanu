import { Injectable } from '@nestjs/common';
import { TasksService } from '../tasks/tasks.service';
import { ShoppingService } from '../shopping/shopping.service';
import { CalendarService } from '../calendar/calendar.service';
import { BudgetService } from '../budget/budget.service';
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
const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: 'string', description, ...extra });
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

export const MCP_TOOLS: ToolDef[] = [
  { name: 'list_tasks', title: 'List family tasks', scope: 'tasks:read', annotations: RO, _meta: { ui: { resourceUri: 'ui://shlanu/tasks.html' } },
    description: 'Use when the user asks what family tasks exist, what is still open, or what was completed. Returns the token family tasks newest first as {items, nextCursor, hasMore} with cursor pagination; never returns another family data.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      status: str('Filter: open for unfinished, completed for done; omit for all.', { enum: ['open', 'completed'] }), ...paginationProps } },
    outputSchema: listOutput('Family tasks with id, title, status, assignee and due date fields.') },
  { name: 'create_task', title: 'Create a family task', scope: 'tasks:write', annotations: WR,
    description: 'Use when the user asks to add a household or family task. Creates it in the token family only and returns {item} with the created task including its id. Confirm the title with the user before calling.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['title'], properties: {
      title: str('Task title in plain language. Required, non-empty.'),
      idempotencyKey: str('Optional client key: retrying with the same key returns the first result instead of duplicating.'),
      description: str('Optional longer details for the task.'),
      dueAt: str('Optional due date-time, ISO 8601.', { format: 'date-time' }) } },
    outputSchema: itemOutput('The created task object including its id and status.') },
  { name: 'complete_task', title: 'Complete a family task', scope: 'tasks:write', annotations: WR,
    description: 'Use when the user says a specific family task is done. Marks it completed by id within the token family only and returns {item} updated. Get the id from list_tasks first; never guess ids.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['id'], properties: {
      id: str('Task id exactly as returned by list_tasks. Required.'),
      idempotencyKey: str('Optional client key: retrying with the same key returns the first result instead of duplicating.') } },
    outputSchema: itemOutput('The updated task object with status COMPLETED.') },
  { name: 'list_events', title: 'List family calendar events', scope: 'calendar:read', annotations: RO, _meta: { ui: { resourceUri: 'ui://shlanu/calendar.html' } },
    description: 'Use when the user asks about the family schedule or upcoming appointments in a date range. Returns token-family events as {items, nextCursor, hasMore}; defaults to the next 7 days when start/end are omitted.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      start: str('Range start, ISO 8601 date-time. Defaults to now.', { format: 'date-time' }),
      end: str('Range end, ISO 8601 date-time. Defaults to 7 days from now.', { format: 'date-time' }), ...paginationProps } },
    outputSchema: listOutput('Calendar events with id, title, start/end and location fields.') },
  { name: 'list_shopping', title: 'List shared shopping items', scope: 'shopping:read', annotations: RO,
    description: 'Use when the user asks what is on the shared household shopping list or what still needs buying. Returns token-family shopping items as {items, nextCursor, hasMore} with cursor pagination.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { ...paginationProps } },
    outputSchema: listOutput('Shopping items with id, name, quantity and bought fields.') },
  { name: 'add_shopping_item', title: 'Add a shopping item', scope: 'shopping:write', annotations: WR,
    description: 'Use when the user asks to add something to the shared shopping list. Adds it to the token family list only and returns {item} created. Confirm the item name with the user before calling.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['name'], properties: {
      name: str('Item name, e.g. milk. Required, non-empty.'),
      idempotencyKey: str('Optional client key: retrying with the same key returns the first result instead of duplicating.'),
      quantity: str('Optional quantity as free text, e.g. "2".') } },
    outputSchema: itemOutput('The created shopping item object including its id.') },
  { name: 'budget_summary', title: 'Household budget summary', scope: 'budget:read', annotations: RO,
    description: 'Use when the user asks how much the household spent this cycle or wants a budget overview. Returns {summary} with current-cycle totals by category and member for the token family only.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    outputSchema: { type: 'object', additionalProperties: false, required: ['summary'],
      properties: { summary: { type: 'object', additionalProperties: true, description: 'Cycle range, total, per-category and per-member breakdowns.' } } } },
];

const DOCS = [
  { id: 'overview', title: 'Shlanu API and MCP overview', body: 'Shlanu is a free Hebrew/English family-management app. MCP Streamable HTTP: POST https://shlanu.com/mcp (alias /v1/mcp). Public questions: POST /ask. OpenAPI: https://shlanu.com/openapi.json. Docs: https://shlanu.com/developers. Family data requires OAuth 2.1 consent or a personal API token created by the owner in Settings.' },
  { id: 'authentication', title: 'Authentication and scopes', body: 'No OAuth authorization server exists; do not look for one. Owner creates a personal API token in Settings (name + scopes, shown once, SHA-256 hash stored, revocable, expiry up to 365 days). Send Authorization: Bearer <token> to /mcp. Scopes: tasks:read, tasks:write, calendar:read, shopping:read, shopping:write, budget:read. 401 missing/invalid/expired/revoked, WWW-Authenticate points to /.well-known/oauth-protected-resource. 403 missing scope. Sandbox Bearer shlanu_sandbox_demo is read-only synthetic data. Policy: https://shlanu.com/auth.md' },
  { id: 'tools', title: 'MCP tools', body: 'list_tasks, create_task, complete_task, list_events, list_shopping, add_shopping_item, budget_summary. List tools: limit 1-100 default 50, opaque cursor, returns {items, nextCursor, hasMore}. All tools return structuredContent matching outputSchema plus JSON text. Family comes from the token, never arguments.' },
  { id: 'errors-rate-limits', title: 'Errors, rate limits, versioning', body: 'JSON-RPC errors; HTTP 401/403/429 where applicable. Rate limit 120 MCP requests/minute per token; X-RateLimit-Limit/Remaining/Reset headers, 429 carries Retry-After. Versioning /v1/ (canonical /v1/mcp, /mcp compatible alias). Deprecation: breaking changes under new /vN/; previous version kept at least 6 months with Deprecation/Sunset headers.' },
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
  list_tasks: [{ id: 'demo-task-1', title: 'לקנות חלב (דמו)', status: 'OPEN' }],
  list_events: [{ id: 'demo-event-1', title: 'ארוחת ערב משפחתית (דמו)' }],
  list_shopping: [{ id: 'demo-item-1', name: 'חלב (דמו)', bought: false }],
  budget_summary: { total: 0, demo: true },
};

const paginate = (items: unknown[], args: Record<string, unknown>) => {
  const limit = Math.min(100, Math.max(1, Number(args.limit) || 50));
  let offset = 0;
  if (typeof args.cursor === 'string' && args.cursor) {
    const decoded = Number(Buffer.from(args.cursor, 'base64url').toString('utf8'));
    if (!Number.isInteger(decoded) || decoded < 0) throw new Error('Invalid cursor');
    offset = decoded;
  }
  const hasMore = offset + limit < items.length;
  const next = hasMore ? Buffer.from(String(offset + limit)).toString('base64url') : null;
  return { items: items.slice(offset, offset + limit), nextCursor: next, hasMore };
};
const structured = (value: Record<string, unknown>) => ({
  content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value,
});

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
  ) {}

  async handle(body: unknown, bearer: string | undefined, docsOnly = false): Promise<{ status: number; payload: unknown }> {
    const req = (body ?? {}) as { id?: unknown; method?: string; params?: Record<string, unknown> };
    const id = req.id ?? null;
    const reply = (result: unknown) => ({ status: 200, payload: { jsonrpc: '2.0', id, result } });
    const error = (code: number, message: string, status = 200) => ({ status, payload: { jsonrpc: '2.0', id, error: { code, message } } });
    const tools = docsOnly ? DOCS_TOOLS : MCP_TOOLS;
    if (req.method === 'initialize') return reply({
      protocolVersion: '2025-03-26', capabilities: { tools: {}, resources: {} },
      serverInfo: { name: docsOnly ? 'shlanu-docs' : 'shlanu', title: docsOnly ? 'Shlanu Documentation' : 'Shlanu', version: '1.1.0' },
      instructions: docsOnly
        ? 'Shlanu documentation MCP: search_documentation first, then get_documentation by id; explain_authentication covers personal API tokens and scopes. Public documentation only, no token and no family data. Product MCP for family tools: POST https://shlanu.com/v1/mcp. Full docs: https://shlanu.com/developers'
        : `Shlanu family tools. Personal API token Bearer auth. Sandbox Bearer ${SANDBOX_TOKEN} read-only demo. Docs https://shlanu.com/developers`,
    });
    if (req.method === 'notifications/initialized' || req.method === 'ping') return reply({});
    if (req.method === 'tools/list') return reply({ tools: tools.map(({ scope: _s, ...t }) => t) });
    if (req.method === 'resources/list') return reply({ resources: UI_RESOURCES });
    if (req.method === 'resources/read') {
      const uri = String(req.params?.uri ?? '');
      const r = UI_RESOURCES.find((x) => x.uri === uri);
      if (!r) return error(-32602, `Unknown resource: ${uri}`);
      const tool = uri.includes('calendar') ? 'list_events' : 'list_tasks';
      return reply({ contents: [{ uri, mimeType: r.mimeType, text: uiHtml(r.name, tool) }] });
    }
    if (req.method !== 'tools/call') return error(-32601, `Method not found: ${req.method ?? ''}`);
    const name = String(req.params?.name ?? '');
    const args = (req.params?.arguments ?? {}) as Record<string, unknown>;
    const tool = tools.find((t) => t.name === name);
    if (!tool) return error(-32602, `Unknown tool: ${name}`);
    const props = (tool.inputSchema.properties ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(args)) if (!(k in props)) return error(-32602, `Unknown argument: ${k}`);
    for (const r of (tool.inputSchema.required as string[] | undefined) ?? [])
      if (args[r] === undefined || args[r] === '') return error(-32602, `Missing required argument: ${r}`);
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
    if (name === 'budget_summary') return { summary: (raw ?? {}) as Record<string, unknown> };
    if (name.startsWith('list_')) return paginate(Array.isArray(raw) ? raw : [], args);
    return { item: (raw ?? {}) as Record<string, unknown> };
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
    switch (name) {
      case 'list_tasks': return this.tasks.getFamilyTasks(p.familyId, {
        status: args.status === 'completed' ? 'completed' : args.status === 'open' ? 'open' : undefined } as never);
      case 'create_task': return this.tasks.createTask(p.familyId, p.userId, {
        title: String(args.title ?? ''), description: args.description ? String(args.description) : undefined,
        dueAt: args.dueAt ? String(args.dueAt) : undefined } as never);
      case 'complete_task': return this.tasks.updateTask(p.familyId, p.userId, String(args.id ?? ''), { status: 'COMPLETED' } as never);
      case 'list_events': {
        const start = args.start ? new Date(String(args.start)) : new Date();
        const end = args.end ? new Date(String(args.end)) : new Date(Date.now() + 7 * 864e5);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) throw new Error('Invalid start/end date-time');
        return this.calendar.getEvents(p.familyId, start, end);
      }
      case 'list_shopping': return this.shopping.getFamilyItems(p.familyId);
      case 'add_shopping_item': return this.shopping.createItem(p.familyId, p.userId, {
        name: String(args.name ?? ''), quantity: args.quantity ? String(args.quantity) : undefined } as never);
      case 'budget_summary': return this.budget.getSummary(p.familyId);
      default: throw new Error(`Unknown tool: ${name}`);
    }
  }
}
