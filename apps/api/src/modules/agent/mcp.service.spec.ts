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
  const budget = { getSummary: vi.fn(async () => ({})) };
  const svc = new McpService(tokens as never, tasks as never, shopping as never, calendar as never, budget as never);
  return { svc, tasks };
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
    await svc.handle(call('list_tasks', { familyId: 'family-B' }), 'shlanu_ok');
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
