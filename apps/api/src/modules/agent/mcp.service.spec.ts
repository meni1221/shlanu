import { describe, expect, it, vi } from 'vitest';
import { McpService } from './mcp.service';
import { SANDBOX_TOKEN } from './agent.constants';

const makeService = (principal: unknown) => {
  const tokens = { authenticate: vi.fn(async () => principal) };
  const tasks = {
    getFamilyTasks: vi.fn(async (familyId: string) => [{ familyId }]),
    createTask: vi.fn(async () => ({ id: 't1' })),
    updateTask: vi.fn(async () => ({ id: 't1', status: 'COMPLETED' })),
  };
  const shopping = { getFamilyItems: vi.fn(async () => []), createItem: vi.fn(async () => ({})) };
  const calendar = { getEvents: vi.fn(async () => []) };
  const budget = { getSummary: vi.fn(async () => ({})), createExpense: vi.fn(async () => ({ id: 'e1' })) };
  const baby = { createLog: vi.fn(async () => ({ id: 'b1' })), listProfiles: vi.fn(async () => []) };
  const empty = {};
  const svc = new McpService(tokens as never, tasks as never, shopping as never, calendar as never,
    budget as never, baby as never, empty as never, empty as never, empty as never, empty as never);
  return { svc, tasks, budget, baby };
};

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
    for (const t of tools) {
      expect(String(t.description).length).toBeGreaterThanOrEqual(80);
      expect((t.outputSchema as {type:string}).type).toBe('object');
      for (const prop of Object.values((t.inputSchema as {properties:Record<string,unknown>}).properties) as Array<Record<string, unknown>>)
        expect(prop.description).toBeTruthy();
    }
  });
  it('structuredContent matches output shape and paginates with cursor', async () => {
    const { svc, tasks } = makeService({ userId: 'u1', familyId: 'f1', scopes: ['tasks:read'], tokenId: 'x' });
    tasks.getFamilyTasks.mockResolvedValue([{ id: '1' }, { id: '2' }, { id: '3' }] as never);
    const page1 = await svc.handle(call('list_tasks', { limit: 2 }), 'shlanu_ok');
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
    tasks.createTask.mockResolvedValue({ id: 'x' } as never);
    const args = { title: 'a', idempotencyKey: 'k1' };
    await svc.handle(call('create_task', args), 'shlanu_ok');
    await svc.handle(call('create_task', args), 'shlanu_ok');
    expect(tasks.createTask).toHaveBeenCalledTimes(1);
  });
});

describe('orank 80: hasMore, public resources, color-scheme', () => {
  it('list output carries hasMore alongside nextCursor', async () => {
    const { svc, tasks } = makeService({ userId: 'u1', familyId: 'f1', scopes: ['tasks:read'], tokenId: 'x' });
    tasks.getFamilyTasks.mockResolvedValue([{ id: '1' }, { id: '2' }] as never);
    const page = await svc.handle(call('list_tasks', { limit: 1 }), 'shlanu_ok');
    const sc = (page.payload as { result: { structuredContent: { hasMore: boolean; nextCursor: string } } })
      .result.structuredContent;
    expect(sc.hasMore).toBe(true);
    expect(sc.nextCursor).toBeTruthy();
    const tools = await svc.handle({ id: 9, method: 'tools/list' }, undefined);
    expect(JSON.stringify(tools.payload)).toContain('"hasMore"');
  });

  it('docs MCP (public, no token) lists and reads ui resources with color-scheme', async () => {
    const { svc } = makeService(null);
    const list = await svc.handle({ id: 1, method: 'resources/list' }, undefined, true);
    expect(JSON.stringify(list.payload)).toContain('ui://shlanu/tasks.html');
    expect(JSON.stringify(list.payload)).toContain('ui://shlanu/calendar.html');
    const read = await svc.handle(
      { id: 2, method: 'resources/read', params: { uri: 'ui://shlanu/calendar.html' } }, undefined, true,
    );
    const text = JSON.stringify(read.payload);
    expect(text).toContain('text/html;profile=mcp-app');
    expect(text).toContain('name=\\"color-scheme\\" content=\\"light dark\\"');
    expect(text).toContain('<!doctype html>');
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
