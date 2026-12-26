import { describe, expect, it, vi } from 'vitest';
import { McpService } from './mcp.service';
import { AGENT_SCOPES, SANDBOX_TOKEN } from './agent.constants';

// Mocks mirror the real product services: most results are wrapped in
// { data } (paged lists: { data, hasMore }; a few plain { success }/{ count }).
// Raw-array/object mocks are what hid the P0 where real tokens got items: []
// and { item: { data } } / { summary: { data } } nesting.
const dataMock = (data: unknown) => vi.fn(async () => ({ data }));
const pageMock = (items: unknown[]) => vi.fn(async (...a: unknown[]) => {
  const q = (a.find((x) => x && typeof x === 'object' && 'limit' in (x as object)) ?? {}) as
    { limit?: number; offset?: number };
  const limit = q.limit ?? 50; const offset = q.offset ?? 0;
  return { data: items.slice(offset, offset + limit), hasMore: offset + limit < items.length };
});

const makeService = (principal: unknown) => {
  const tokens = { authenticate: vi.fn(async () => principal) };
  const tasks = {
    getFamilyTasks: pageMock([{ id: 't1', title: 'x', status: 'OPEN' }]),
    getTask: dataMock({ id: 't1', title: 'x', status: 'OPEN' }),
    createTask: dataMock({ id: 't1', title: 'x', status: 'OPEN' }),
    updateTask: dataMock({ id: 't1', status: 'COMPLETED' }),
    deleteTask: vi.fn(async () => ({ success: true })),
    bulkDeleteTasks: vi.fn(async () => ({ success: true, deleted: 1 })),
  };
  const shopping = {
    getFamilyItems: dataMock([{ id: 's1', name: 'חלב', quantity: '1', isBought: false }]),
    createItem: dataMock({ id: 's2', name: 'לחם', isBought: false }),
    updateItem: dataMock({ id: 's1', isBought: true }),
    deleteItem: vi.fn(async () => ({ success: true })),
    clearBoughtItems: vi.fn(async () => ({ success: true, cleared: 1 })),
  };
  const calendar = {
    getEvents: dataMock([{ id: 'e1', title: 'ארוחה', startsAt: '2026-12-23T17:00:00.000Z', endsAt: '2026-12-23T19:00:00.000Z', syncedToGoogle: false }]),
    createEvent: dataMock({ id: 'e1', title: 'ארוחה', startsAt: '2026-12-23T17:00:00.000Z' }),
    updateEvent: dataMock({ id: 'e1', title: 'ארוחה' }),
    deleteEvent: vi.fn(async () => ({ success: true })),
  };
  const googleCalendar = {
    getStatus: dataMock({ connected: true }),
    syncNow: dataMock({ synced: true }),
  };
  const budget = {
    getSummary: dataMock({ monthlyExpenses: 120, budgetTotal: 1000, remaining: 880 }),
    getBudgets: dataMock([{ id: 'bud1', name: 'מזון', amount: 2500 }]),
    createBudget: dataMock({ id: 'bud1', name: 'מזון', amount: 2500 }),
    updateBudget: dataMock({ id: 'bud1', amount: 2600 }),
    deleteBudget: vi.fn(async () => ({ success: true })),
    getExpenses: pageMock([{ id: 'exp1', amount: 42, category: 'food' }]),
    createExpense: dataMock({ id: 'exp1', amount: 42, category: 'food' }),
    updateExpense: dataMock({ id: 'exp1', amount: 43 }),
    deleteExpense: vi.fn(async () => ({ success: true })),
    updateCycle: dataMock({ monthlyExpenses: 120, budgetTotal: 1000, remaining: 880 }),
  };
  const baby = {
    listProfiles: dataMock([{ id: 'baby1', displayName: 'תינוק' }]),
    createProfile: dataMock({ id: 'baby1', displayName: 'תינוק' }),
    updateProfile: dataMock({ id: 'baby1', displayName: 'תינוק' }),
    deleteProfile: vi.fn(async () => ({ success: true })),
    getLogs: pageMock([{ id: 'log1', type: 'FEEDING' }]),
    createLog: dataMock({ id: 'log1', type: 'FEEDING' }),
    updateLog: dataMock({ id: 'log1', type: 'FEEDING' }),
    deleteLog: vi.fn(async () => ({ success: true })),
  };
  const families = {
    getCurrentFamily: dataMock({ id: 'f1', name: 'משפחה', memberCount: 2 }),
    updateCurrentFamily: dataMock({ id: 'f1', name: 'משפחה' }),
    getMembers: dataMock([{ userId: 'u1', displayName: 'דמו', role: 'OWNER' }]),
    getCustomCategories: dataMock({ task: [], event: [], expense: [] }),
    addCustomCategory: dataMock({ task: ['home'], event: [], expense: [] }),
    getInvitations: dataMock([{ id: 'inv1', email: 'a@example.com', status: 'PENDING' }]),
    createInvitation: dataMock({ id: 'inv1', email: 'a@example.com' }),
    createQrInvitation: dataMock({ code: 'qr1', joinUrl: 'https://shlanu.com/join/qr1' }),
    revokeInvitation: vi.fn(async () => ({ success: true })),
  };
  const notifications = {
    getNotifications: pageMock([{ id: 'n1', title: 'התראה' }]),
    getUnreadCount: vi.fn(async () => ({ count: 1 })),
    markAsRead: vi.fn(async () => ({ success: true })),
    markAllAsRead: vi.fn(async () => ({ success: true, updated: 1 })),
  };
  const settings = {
    getProfile: dataMock({ displayName: 'דמו', preferredLocale: 'he' }),
    updateProfile: dataMock({ displayName: 'דמו', preferredLocale: 'he' }),
    updatePreferences: dataMock({ displayName: 'דמו', preferredLocale: 'he' }),
  };
  const svc = new McpService(tokens as never, tasks as never, shopping as never, calendar as never,
    budget as never, baby as never, families as never, notifications as never, settings as never,
    googleCalendar as never);
  return { svc, tasks, shopping, calendar, budget, baby, families, notifications, settings };
};

const structuredOf = (res: { payload: unknown }) =>
  (res.payload as { result: { structuredContent: Record<string, unknown> } }).result.structuredContent;
const errorCodeOf = (res: { payload: unknown }) =>
  (res.payload as { error?: { code: number } }).error?.code;

const call = (name: string, args: Record<string, unknown> = {}) => ({
  jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args },
});

describe('MCP auth, scopes and family isolation', () => {
  it('initialize and tools/list need no token', async () => {
    const { svc } = makeService(null);
    expect((await svc.handle({ jsonrpc: '2.0', id: 1, method: 'initialize' }, undefined)).status).toBe(200);
    const list = await svc.handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, undefined);
    expect(JSON.stringify(list.payload)).toContain('list_tasks');
  });

  it('rejects missing/invalid token with 401', async () => {
    const { svc } = makeService(null);
    expect((await svc.handle(call('list_tasks'), undefined)).status).toBe(401);
    expect((await svc.handle(call('list_tasks'), 'shlanu_bad')).status).toBe(401);
  });

  it('rejects a token missing the tool scope with 403', async () => {
    const { svc } = makeService({ userId: 'u1', familyId: 'f1', scopes: ['tasks:read'], tokenId: 'x' });
    expect((await svc.handle(call('create_task', { title: 'x' }), 'shlanu_ok')).status).toBe(403);
  });

  it('family always comes from the token, never from arguments', async () => {
    const { svc, tasks } = makeService({ userId: 'u1', familyId: 'family-A', scopes: ['tasks:read'], tokenId: 'x' });
    const rejected = await svc.handle(call('list_tasks', { familyId: 'family-B' }), 'shlanu_ok');
    expect(JSON.stringify(rejected.payload)).toContain('Unknown argument');
    expect(tasks.getFamilyTasks).not.toHaveBeenCalled();
    await svc.handle(call('list_tasks'), 'shlanu_ok');
    expect(tasks.getFamilyTasks).toHaveBeenCalledWith('family-A', expect.anything());
  });

  it('sandbox token is read-only demo data', async () => {
    const { svc, tasks } = makeService(null);
    const read = await svc.handle(call('list_tasks'), SANDBOX_TOKEN);
    expect(read.status).toBe(200);
    expect(JSON.stringify(read.payload)).toContain('דמו');
    expect(tasks.getFamilyTasks).not.toHaveBeenCalled();
    expect((await svc.handle(call('create_task', { title: 'x' }), SANDBOX_TOKEN)).status).toBe(403);
  });
});

describe('Phase 2: tool quality, pagination, docs MCP, rate limit', () => {
  it('every tool has 80+ char description, outputSchema and described params', async () => {
    const { svc } = makeService(null);
    const list = await svc.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, undefined);
    const tools = (list.payload as { result: { tools: Array<Record<string, never>> } }).result.tools;
    expect(tools).toHaveLength(52);
    // ~44.7k chars keeps tools/list under the 10,000-token budget.
    expect(JSON.stringify(tools).length).toBeLessThan(45000);
    const expectDescribed = (schema: Record<string, unknown>): void => {
      const props = (schema.properties ?? {}) as Record<string, Record<string, unknown>>;
      for (const prop of Object.values(props)) {
        expect(prop.description).toBeTruthy();
        expectDescribed(prop);
      }
      const items = schema.items as Record<string, unknown> | undefined;
      if (items) {
        expect(items.description).toBeTruthy();
        expectDescribed(items);
      }
    };
    for (const t of tools) {
      expect(String(t.description).length).toBeGreaterThanOrEqual(80);
      expect((t.outputSchema as {type:string}).type).toBe('object');
      expectDescribed(t.inputSchema as Record<string, unknown>);
      expectDescribed(t.outputSchema as Record<string, unknown>);
      const out = JSON.stringify(t.outputSchema);
      for (const generic of ['"Result."', '"Items."', '"Item."']) expect(out).not.toContain(generic);
    }
    const words = (d: string) => new Set(d.toLowerCase().match(/[a-z]+/g) ?? []);
    for (let i = 0; i < tools.length; i++) for (let j = i + 1; j < tools.length; j++) {
      const a = words(String(tools[i].description)); const b = words(String(tools[j].description));
      const shared = [...a].filter((w) => b.has(w)).length;
      expect(shared / Math.max(a.size, b.size)).toBeLessThan(0.62);
    }
  });
  it('structuredContent matches output shape and paginates with cursor', async () => {
    const { svc, tasks } = makeService({ userId: 'u1', familyId: 'f1', scopes: ['tasks:read'], tokenId: 'x' });
    const all = [{ id: '1' }, { id: '2' }, { id: '3' }];
    tasks.getFamilyTasks.mockImplementation((async (_f: string, q: { limit: number; offset: number }) =>
      ({ data: all.slice(q.offset, q.offset + q.limit), hasMore: q.offset + q.limit < all.length })) as never);
    const page1 = await svc.handle(call('list_tasks', { limit: 2 }), 'shlanu_ok');
    expect(tasks.getFamilyTasks).toHaveBeenCalledWith('f1', expect.objectContaining({ limit: 2, offset: 0 }));
    const sc1 = (page1.payload as {result:{structuredContent:{items:unknown[];nextCursor:string}}}).result.structuredContent;
    expect(sc1.items).toHaveLength(2); expect(sc1.nextCursor).toBeTruthy();
    const page2 = await svc.handle(call('list_tasks', { limit: 2, cursor: sc1.nextCursor }), 'shlanu_ok');
    const sc2 = (page2.payload as {result:{structuredContent:{items:unknown[];nextCursor:null}}}).result.structuredContent;
    expect(sc2.items).toHaveLength(1); expect(sc2.nextCursor).toBeNull();
  });
  it('rejects unknown arguments and missing required fields', async () => {
    const { svc } = makeService({ userId: 'u1', familyId: 'f1', scopes: ['tasks:write'], tokenId: 'x' });
    expect(JSON.stringify((await svc.handle(call('create_task', { familyId: 'x' }), 'shlanu_ok')).payload)).toContain('Unknown argument');
    expect(JSON.stringify((await svc.handle(call('create_task', {}), 'shlanu_ok')).payload)).toContain('Missing required');
  });
  it('docs MCP is public and never touches family services', async () => {
    const { svc, tasks } = makeService(null);
    const res = await svc.handle(call('search_documentation', { query: 'authentication' }), undefined, true);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.payload)).toContain('authentication');
    expect(tasks.getFamilyTasks).not.toHaveBeenCalled();
  });
  it('rate limiter blocks after limit with retryAfter', async () => {
    const { RateLimiter } = await import('./mcp.service');
    const rl = new RateLimiter(2, 60_000);
    expect(rl.check('k', 1000).allowed).toBe(true);
    expect(rl.check('k', 1000).allowed).toBe(true);
    const third = rl.check('k', 1000);
    expect(third.allowed).toBe(false); expect(third.retryAfter).toBeGreaterThan(0);
  });
});

describe('orank 77: ui resources, idempotency, docs instructions', () => {
  it('resources/list + read ui, tools carry _meta.ui', async () => {
    const { svc } = makeService(null);
    const list = await svc.handle({ id: 1, method: 'resources/list' }, undefined);
    expect(JSON.stringify(list.payload)).toContain('ui://shlanu/tasks.html');
    const read = await svc.handle({ id: 2, method: 'resources/read', params: { uri: 'ui://shlanu/tasks.html' } }, undefined);
    expect(JSON.stringify(read.payload)).toContain('text/html;profile=mcp-app');
    const tools = await svc.handle({ id: 3, method: 'tools/list' }, undefined);
    expect(JSON.stringify(tools.payload)).toContain('resourceUri');
  });
  it('docs instructions >= 100 chars', async () => {
    const { svc } = makeService(null);
    const r = await svc.handle({ id: 1, method: 'initialize' }, undefined, true);
    const ins = (r.payload as { result: { instructions: string } }).result.instructions;
    expect(ins.length).toBeGreaterThanOrEqual(100);
  });
  it('idempotencyKey dedupes write retries', async () => {
    const { svc, tasks } = makeService({ userId: 'u1', familyId: 'f1', scopes: ['tasks:write'], tokenId: 't1' });
    tasks.createTask.mockResolvedValue({ data: { id: 'x' } } as never);
    const args = { title: 'a', idempotencyKey: 'k1' };
    await svc.handle(call('create_task', args), 'shlanu_ok');
    await svc.handle(call('create_task', args), 'shlanu_ok');
    expect(tasks.createTask).toHaveBeenCalledTimes(1);
  });
});

describe('orank 80: hasMore, public resources, color-scheme', () => {
  it('list output carries hasMore alongside nextCursor', async () => {
    const { svc, tasks } = makeService({ userId: 'u1', familyId: 'f1', scopes: ['tasks:read'], tokenId: 'x' });
    tasks.getFamilyTasks.mockResolvedValue({ data: [{ id: '1' }], hasMore: true } as never);
    const page = await svc.handle(call('list_tasks', { limit: 1 }), 'shlanu_ok');
    const sc = (page.payload as { result: { structuredContent: { hasMore: boolean; nextCursor: string } } })
      .result.structuredContent;
    expect(sc.hasMore).toBe(true);
    expect(sc.nextCursor).toBeTruthy();
    const tools = await svc.handle({ id: 9, method: 'tools/list' }, undefined);
    expect(JSON.stringify(tools.payload)).toContain('"hasMore"');
  });

  it('docs MCP exposes no ui resources (its tools cannot feed them)', async () => {
    const { svc } = makeService(null);
    const list = await svc.handle({ id: 1, method: 'resources/list' }, undefined, true);
    expect((list.payload as { result: { resources: unknown[] } }).result.resources).toEqual([]);
    const read = await svc.handle(
      { id: 2, method: 'resources/read', params: { uri: 'ui://shlanu/calendar.html' } }, undefined, true,
    );
    expect(JSON.stringify(read.payload)).toContain('Unknown resource');
    const init = await svc.handle({ id: 3, method: 'initialize' }, undefined, true);
    expect(JSON.stringify(init.payload)).not.toContain('"resources"');
  });

  it('search_documentation paginates with limit/cursor/hasMore', async () => {
    const { svc } = makeService(null);
    const res = await svc.handle(call('search_documentation', { query: 'a', limit: 1 }), undefined, true);
    const sc = (res.payload as { result: { structuredContent: { items: unknown[]; hasMore: boolean } } })
      .result.structuredContent;
    expect(sc.items).toHaveLength(1);
    expect(sc.hasMore).toBe(true);
  });
});

describe('full-system MCP coverage', () => {
  it('covers every domain with read and write tools', async () => {
    const { svc } = makeService(null);
    const list = await svc.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, undefined);
    const names = (list.payload as { result: { tools: Array<{ name: string }> } }).result.tools.map((t) => t.name);
    for (const n of ['create_event', 'delete_event', 'update_shopping_item', 'create_expense',
      'list_expenses', 'create_baby_log', 'list_baby_logs', 'get_family', 'create_qr_invitation',
      'list_notifications', 'mark_all_notifications_read', 'get_profile', 'update_preferences',
      'sync_google_calendar', 'bulk_delete_tasks'])
      expect(names).toContain(n);
  });
  it('new write tools are scope-gated and family-isolated', async () => {
    const denied = makeService({ userId: 'u1', familyId: 'f1', scopes: ['budget:read'], tokenId: 'x' });
    expect((await denied.svc.handle(call('create_expense',
      { amount: 10, category: 'food', occurredAt: '2026-12-22T10:00:00Z' }), 'shlanu_ok')).status).toBe(403);
    const ok = makeService({ userId: 'u1', familyId: 'family-A', scopes: ['budget:write', 'baby:write'], tokenId: 'x' });
    await ok.svc.handle(call('create_expense',
      { amount: 10, category: 'food', occurredAt: '2026-12-22T10:00:00Z' }), 'shlanu_ok');
    expect(ok.budget.createExpense).toHaveBeenCalledWith('family-A', 'u1',
      expect.objectContaining({ amount: 10, category: 'food' }));
    await ok.svc.handle(call('create_baby_log',
      { type: 'FEEDING', occurredAt: '2026-12-22T10:00:00Z' }), 'shlanu_ok');
    expect(ok.baby.createLog).toHaveBeenCalledWith('family-A', 'u1',
      expect.objectContaining({ type: 'FEEDING' }));
  });
  it('sandbox reads new domains as demo, writes stay forbidden', async () => {
    const { svc, baby } = makeService(null);
    const read = await svc.handle(call('list_baby_profiles'), SANDBOX_TOKEN);
    expect(read.status).toBe(200);
    expect(JSON.stringify(read.payload)).toContain('דמו');
    expect(baby.listProfiles).not.toHaveBeenCalled();
    expect((await svc.handle(call('create_baby_log',
      { type: 'FEEDING', occurredAt: '2026-12-22T10:00:00Z' }), SANDBOX_TOKEN)).status).toBe(403);
    expect((await svc.handle(call('delete_task', { id: 't1' }), SANDBOX_TOKEN)).status).toBe(403);
  });
});

describe('P0 contract: { data } envelope unwrapping for every tool', () => {
  const principal = { userId: 'u1', familyId: 'f1', scopes: [...AGENT_SCOPES], tokenId: 'x' };
  const when = '2026-12-23T17:00:00.000Z';
  const cases: Array<[string, Record<string, unknown>]> = [
    ['list_tasks', {}], ['get_task', { id: 't1' }], ['create_task', { title: 'x' }],
    ['update_task', { id: 't1', title: 'y' }], ['complete_task', { id: 't1' }],
    ['delete_task', { id: 't1' }], ['bulk_delete_tasks', { ids: ['t1'] }],
    ['list_events', {}], ['create_event', { title: 'x', startsAt: when, endsAt: '2026-12-23T19:00:00.000Z' }],
    ['update_event', { id: 'e1', title: 'y' }], ['delete_event', { id: 'e1' }],
    ['google_calendar_status', {}], ['sync_google_calendar', {}],
    ['list_shopping', {}], ['add_shopping_item', { name: 'לחם' }],
    ['update_shopping_item', { id: 's1', isBought: true }], ['delete_shopping_item', { id: 's1' }],
    ['clear_bought_shopping', {}],
    ['budget_summary', {}], ['list_budgets', {}], ['create_budget', { name: 'מזון', amount: 100 }],
    ['update_budget', { id: 'bud1', amount: 200 }], ['delete_budget', { id: 'bud1' }],
    ['list_expenses', {}], ['create_expense', { amount: 10, category: 'food', occurredAt: when }],
    ['update_expense', { id: 'exp1', amount: 11 }], ['delete_expense', { id: 'exp1' }],
    ['update_budget_cycle', { budgetStartDay: 10 }],
    ['list_baby_profiles', {}], ['create_baby_profile', { displayName: 'תינוק' }],
    ['update_baby_profile', { id: 'baby1', displayName: 'תינוק' }], ['delete_baby_profile', { id: 'baby1' }],
    ['list_baby_logs', {}], ['create_baby_log', { type: 'FEEDING', occurredAt: when }],
    ['update_baby_log', { id: 'log1', note: 'x' }], ['delete_baby_log', { id: 'log1' }],
    ['get_family', {}], ['update_family', { name: 'משפחה' }], ['list_family_members', {}],
    ['get_categories', {}], ['add_custom_category', { kind: 'task', name: 'home' }],
    ['list_invitations', {}], ['create_invitation', { email: 'a@example.com' }],
    ['create_qr_invitation', {}], ['revoke_invitation', { id: 'inv1' }],
    ['list_notifications', {}], ['unread_notifications_count', {}],
    ['mark_notification_read', { id: 'n1' }], ['mark_all_notifications_read', {}],
    ['get_profile', {}], ['update_profile', { displayName: 'דמו' }],
    ['update_preferences', { notificationPreferences: { dailyDigest: true } }],
  ];

  it('covers all 52 tools', () => { expect(cases).toHaveLength(52); });

  it.each(cases)('%s returns unwrapped structuredContent', async (name, args) => {
    const { svc } = makeService(principal);
    const res = await svc.handle(call(name, args), 'shlanu_ok');
    expect(res.status).toBe(200);
    const sc = structuredOf(res);
    expect(sc).toBeTruthy();
    if (name.startsWith('list_')) {
      expect(Array.isArray(sc.items)).toBe(true);
      expect((sc.items as unknown[]).length).toBeGreaterThan(0);
      expect(typeof sc.hasMore).toBe('boolean');
      expect(sc).not.toHaveProperty('data');
    } else if (name === 'budget_summary') {
      expect(sc.summary).toEqual({ monthlyExpenses: 120, budgetTotal: 1000, remaining: 880 });
    } else {
      expect(sc.item).toBeTruthy();
      expect(typeof sc.item).toBe('object');
      expect(sc.item).not.toHaveProperty('data');
    }
  });

  it('real-token list fields use service names (isBought, startsAt)', async () => {
    const { svc } = makeService(principal);
    const shopping = structuredOf(await svc.handle(call('list_shopping'), 'shlanu_ok'));
    expect((shopping.items as Array<Record<string, unknown>>)[0].isBought).toBe(false);
    const events = structuredOf(await svc.handle(call('list_events'), 'shlanu_ok'));
    expect((events.items as Array<Record<string, unknown>>)[0].startsAt).toBeTruthy();
  });

  it('sandbox serves every read tool incl. budget_summary with real field names', async () => {
    const { svc } = makeService(null);
    const budget = structuredOf(await svc.handle(call('budget_summary'), SANDBOX_TOKEN));
    expect((budget.summary as Record<string, unknown>).demo).toBe(true);
    expect(budget.summary).not.toHaveProperty('data');
    const shopping = structuredOf(await svc.handle(call('list_shopping'), SANDBOX_TOKEN));
    const item = (shopping.items as Array<Record<string, unknown>>)[0];
    expect(item.isBought).toBe(false);
    expect(item).not.toHaveProperty('bought');
    const events = structuredOf(await svc.handle(call('list_events'), SANDBOX_TOKEN));
    const event = (events.items as Array<Record<string, unknown>>)[0];
    expect(typeof event.startsAt).toBe('string');
    expect(typeof event.endsAt).toBe('string');
  });
});

describe('P0 validation: invalid params are -32602', () => {
  const principal = { userId: 'u1', familyId: 'f1', scopes: [...AGENT_SCOPES], tokenId: 'x' };

  it('rejects bad enum, wrong types and out-of-range limit', async () => {
    const { svc, tasks } = makeService(principal);
    for (const args of [
      { status: 'done' }, { status: 3 }, { limit: 0 }, { limit: 101 },
      { limit: 1.5 }, { limit: '2' }, { cursor: 5 },
    ]) expect(errorCodeOf(await svc.handle(call('list_tasks', args), 'shlanu_ok'))).toBe(-32602);
    expect(tasks.getFamilyTasks).not.toHaveBeenCalled();
    expect(errorCodeOf(await svc.handle(call('create_task', { title: 'x', priority: 'WHATEVER' }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('update_budget_cycle', { budgetStartDay: 29 }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('bulk_delete_tasks', { ids: [] }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('bulk_delete_tasks', { ids: [1] }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('update_shopping_item', { id: 's1', isBought: 'yes' }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('create_expense',
      { amount: '10', category: 'food', occurredAt: '2026-12-23T17:00:00Z' }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('update_preferences',
      { notificationPreferences: { dailyDigest: 'yes' } }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('update_preferences',
      { notificationPreferences: { nope: true } }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('create_invitation', { email: 'not-an-email' }), 'shlanu_ok'))).toBe(-32602);
    // Nullable enum stays valid.
    const ok = await svc.handle(call('create_event',
      { title: 'x', startsAt: '2026-12-23T17:00:00Z', endsAt: '2026-12-23T18:00:00Z', reminderMinutesBefore: null }), 'shlanu_ok');
    expect(errorCodeOf(ok)).toBeUndefined();
  });

  it('maps reminderMinutesBefore to the calendar service reminderMinutes', async () => {
    const { svc, calendar } = makeService(principal);
    const res = await svc.handle(call('create_event',
      { title: 'x', startsAt: '2026-12-23T17:00:00Z', endsAt: '2026-12-23T18:00:00Z', reminderMinutesBefore: 15 }), 'shlanu_ok');
    expect(errorCodeOf(res)).toBeUndefined();
    expect(calendar.createEvent).toHaveBeenCalledWith('f1', 'u1',
      expect.objectContaining({ reminderMinutes: 15 }));
    expect((calendar.createEvent.mock.calls[0] as unknown[])[2]).not.toHaveProperty('reminderMinutesBefore');
  });

  it('rejects malformed cursors instead of silently paging from 0', async () => {
    const { svc } = makeService(principal);
    for (const cursor of ['', '!!!', 'abc', Buffer.from('-1').toString('base64url'),
      Buffer.from('1.5').toString('base64url'), Buffer.from('007').toString('base64url')])
      expect(errorCodeOf(await svc.handle(call('list_shopping', { cursor }), 'shlanu_ok'))).toBe(-32602);
    const ok = await svc.handle(call('list_shopping', { cursor: Buffer.from('0').toString('base64url') }), 'shlanu_ok');
    expect(ok.status).toBe(200);
    expect(errorCodeOf(ok)).toBeUndefined();
  });

  it('rejects wrong-typed write args, blank required strings and bad date-times', async () => {
    const { svc, tasks } = makeService(principal);
    expect(errorCodeOf(await svc.handle(call('create_task', { title: 42 }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('create_task', { title: '   ' }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('create_task', { title: 'x', dueAt: 'not-a-date' }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('list_events', { start: 'nope' }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('list_events',
      { start: '2026-12-24T00:00:00Z', end: '2026-12-23T00:00:00Z' }), 'shlanu_ok'))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('create_event',
      { title: 'x', startsAt: '2026-12-23T18:00:00Z', endsAt: '2026-12-23T17:00:00Z' }), 'shlanu_ok'))).toBe(-32602);
    expect(tasks.createTask).not.toHaveBeenCalled();
  });

  it('rejects non-object arguments and bad docs enum/cursor', async () => {
    const { svc } = makeService(principal);
    const bad = await svc.handle(
      { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_tasks', arguments: 'x' } }, 'shlanu_ok');
    expect(errorCodeOf(bad)).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('get_documentation', { id: 'nope' }), undefined, true))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('search_documentation', { query: 7 }), undefined, true))).toBe(-32602);
    expect(errorCodeOf(await svc.handle(call('search_documentation', { query: 'a', cursor: '!!' }), undefined, true))).toBe(-32602);
  });

  it('explain_authentication describes the real OAuth 2.1 server', async () => {
    const { svc } = makeService(null);
    const res = await svc.handle(call('explain_authentication'), undefined, true);
    const text = JSON.stringify(res.payload);
    expect(text).toContain('OAuth 2.1');
    expect(text).toContain('/oauth/authorize');
    expect(text).not.toContain('No OAuth authorization server exists');
  });
});

describe('tool annotations', () => {
  type Annotated = { name: string; annotations: Record<string, boolean> };
  const listTools = async (docsOnly = false) => {
    const { svc } = makeService(null);
    const list = await svc.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, undefined, docsOnly);
    return (list.payload as { result: { tools: Annotated[] } }).result.tools;
  };

  it('every family and docs tool publishes all four hints', async () => {
    const tools = [...await listTools(), ...await listTools(true)];
    expect(tools).toHaveLength(55);
    for (const t of tools) {
      expect(Object.keys(t.annotations).sort()).toEqual(
        ['destructiveHint', 'idempotentHint', 'openWorldHint', 'readOnlyHint']);
      for (const hint of Object.values(t.annotations)) expect(typeof hint).toBe('boolean');
      if (t.annotations.readOnlyHint) expect(t.annotations.destructiveHint).toBe(false);
    }
  });

  it('destructive and open-world hints match real behavior', async () => {
    const byName = new Map((await listTools()).map((t) => [t.name, t.annotations]));
    const destructive = [...byName].filter(([, a]) => a.destructiveHint).map(([n]) => n).sort();
    expect(destructive).toEqual([
      'bulk_delete_tasks', 'clear_bought_shopping', 'create_qr_invitation', 'delete_baby_log',
      'delete_baby_profile', 'delete_budget', 'delete_event', 'delete_expense',
      'delete_shopping_item', 'delete_task', 'revoke_invitation', 'sync_google_calendar',
    ]);
    const openWorld = [...byName].filter(([, a]) => a.openWorldHint).map(([n]) => n).sort();
    expect(openWorld).toEqual(['create_invitation', 'sync_google_calendar']);
    expect(byName.get('list_tasks')).toEqual(
      { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
    expect(byName.get('create_task')?.idempotentHint).toBe(false);
    // Repeating a delete/revoke has no additional effect; creating a QR
    // code revokes the previous one and a sync can pull new external
    // changes, so those two stay non-idempotent.
    for (const name of ['delete_task', 'bulk_delete_tasks', 'delete_event', 'delete_shopping_item',
      'clear_bought_shopping', 'delete_budget', 'delete_expense', 'delete_baby_profile',
      'delete_baby_log', 'revoke_invitation', 'add_custom_category'])
      expect(byName.get(name)?.idempotentHint, name).toBe(true);
    expect(byName.get('create_qr_invitation')).toEqual(
      { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false });
    expect(byName.get('sync_google_calendar')?.idempotentHint).toBe(false);
    expect(byName.get('update_task')?.idempotentHint).toBe(true);
    expect(byName.get('complete_task')?.idempotentHint).toBe(true);
  });
});
