import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isAppPath,
  isPublicPath,
  registerAppWebMcpTools,
  registerWebMcpTools,
  setWebMcpAppAccessEnabled,
} from './index';
import type { ModelContextTool, WebMcpApiClient } from './types';

const stubPage = (pathname: string, modelContext?: unknown, navigatorContext?: unknown) => {
  const location = { pathname, assign: vi.fn() };
  vi.stubGlobal('window', { location, confirm: vi.fn(() => true) });
  vi.stubGlobal('document', modelContext ? { modelContext } : {});
  vi.stubGlobal('navigator', navigatorContext ? { modelContext: navigatorContext } : {});
  return location;
};

const collectingContext = () => {
  const tools: ModelContextTool[] = [];
  return {
    tools,
    modelContext: {
      registerTool: (tool: ModelContextTool) => tools.push(tool),
    },
  };
};

const toolByName = (tools: ModelContextTool[], name: string): ModelContextTool => {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Missing tool ${name}`);
  return tool;
};

const resultText = (result: { content: Array<{ text: string }> }): string =>
  result.content[0].text;

afterEach(() => {
  setWebMcpAppAccessEnabled(false);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('paths', () => {
  it('separates public pages from the signed-in app', () => {
    expect(isPublicPath('/')).toBe(true);
    expect(isPublicPath('/privacy')).toBe(true);
    expect(isPublicPath('/accessibility/')).toBe(true);
    expect(isPublicPath('/app')).toBe(false);
    expect(isPublicPath('/invite/abc')).toBe(false);
    expect(isAppPath('/app')).toBe(true);
    expect(isAppPath('/app/tasks')).toBe(true);
    expect(isAppPath('/application')).toBe(false);
    expect(isAppPath('/login')).toBe(false);
  });
});

describe('registerWebMcpTools', () => {
  it('registers only read-only tools on a public page through document.modelContext', async () => {
    const documentContext = collectingContext();
    const navigatorContext = collectingContext();
    stubPage('/', documentContext.modelContext, navigatorContext.modelContext);

    const navigate = vi.fn();
    expect(registerWebMcpTools(navigate)).toBe(true);
    expect(registerWebMcpTools(navigate)).toBe(true);
    expect(navigatorContext.tools).toEqual([]);
    expect(documentContext.tools.map((tool) => tool.name)).toEqual([
      'open_shlanu_topic',
      'list_shlanu_topics',
      'ask_shlanu',
      'open_shlanu_app',
    ]);
    expect(
      documentContext.tools.every(
        (tool) =>
          tool.annotations.readOnlyHint &&
          !tool.annotations.destructiveHint &&
          tool.annotations.idempotentHint &&
          !tool.annotations.openWorldHint,
      ),
    ).toBe(true);

    await toolByName(documentContext.tools, 'open_shlanu_topic').execute({ topic: 'calendar' });
    expect(navigate).toHaveBeenCalledWith('/family-calendar');
  });

  it('uses navigator.modelContext only as a fallback', () => {
    const navigatorContext = collectingContext();
    stubPage('/privacy', undefined, navigatorContext.modelContext);
    expect(registerWebMcpTools(vi.fn())).toBe(true);
    expect(navigatorContext.tools).toHaveLength(4);
  });

  it('does not register public tools inside the app', () => {
    const context = collectingContext();
    stubPage('/app/tasks', context.modelContext);
    expect(registerWebMcpTools(vi.fn())).toBe(false);
    expect(context.tools).toEqual([]);
  });
});

describe('registerAppWebMcpTools', () => {
  it('registers write tools only inside /app for a signed-in user', () => {
    const outside = collectingContext();
    stubPage('/login', outside.modelContext);
    expect(registerAppWebMcpTools({ isAuthenticated: true })).toBe(false);
    expect(outside.tools).toEqual([]);

    const signedOut = collectingContext();
    stubPage('/app/tasks', signedOut.modelContext);
    expect(registerAppWebMcpTools({ isAuthenticated: false })).toBe(false);
    expect(signedOut.tools).toEqual([]);

    const signedIn = collectingContext();
    stubPage('/app/tasks', signedIn.modelContext);
    expect(registerAppWebMcpTools({ isAuthenticated: true })).toBe(true);
    expect(registerAppWebMcpTools({ isAuthenticated: true })).toBe(true);
    expect(signedIn.tools.map((tool) => tool.name)).toEqual([
      'create_shlanu_task',
      'add_shlanu_shopping_item',
      'update_shlanu_task',
    ]);
    expect(
      signedIn.tools.every(
        (tool) =>
          !tool.annotations.readOnlyHint &&
          !tool.annotations.destructiveHint &&
          !tool.annotations.openWorldHint,
      ),
    ).toBe(true);
    expect(toolByName(signedIn.tools, 'create_shlanu_task').annotations.idempotentHint).toBe(false);
    expect(toolByName(signedIn.tools, 'add_shlanu_shopping_item').annotations.idempotentHint).toBe(false);
    expect(toolByName(signedIn.tools, 'update_shlanu_task').annotations.idempotentHint).toBe(true);
  });

  it('creates a task through the authenticated API only after confirmation', async () => {
    const context = collectingContext();
    stubPage('/app', context.modelContext);
    const client: WebMcpApiClient = {
      get: vi.fn(async () => ({ id: 'user-1' })),
      post: vi.fn(async () => ({ data: { id: 'task-1', status: 'OPEN' } })),
      patch: vi.fn(),
    };
    const confirm = vi.fn(() => true);
    const refresh = vi.fn();
    registerAppWebMcpTools({ isAuthenticated: true, client, confirm, refresh });

    const result = await toolByName(context.tools, 'create_shlanu_task').execute({
      title: '  לקנות מתנה  ',
      description: '  ליום הולדת  ',
      priority: 'HIGH',
      category: 'משפחה',
      dueAt: '2026-12-27T10:00:00+02:00',
    });

    expect(client.get).toHaveBeenCalledWith('/api/v1/auth/me');
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('לקנות מתנה'));
    expect(client.post).toHaveBeenCalledWith('/api/v1/tasks', {
      title: 'לקנות מתנה',
      description: 'ליום הולדת',
      priority: 'HIGH',
      category: 'משפחה',
      dueAt: '2026-12-27T08:00:00.000Z',
    });
    expect(refresh).toHaveBeenCalledWith('tasks');
    expect(resultText(result)).toContain('task-1');
  });

  it('does not write when the user cancels task creation or shopping addition', async () => {
    const context = collectingContext();
    stubPage('/app/shopping', context.modelContext);
    const client: WebMcpApiClient = {
      get: vi.fn(async () => ({ id: 'user-1' })),
      post: vi.fn(),
      patch: vi.fn(),
    };
    const confirm = vi.fn(() => false);
    registerAppWebMcpTools({ isAuthenticated: true, client, confirm });

    await toolByName(context.tools, 'create_shlanu_task').execute({ title: 'משימה' });
    const result = await toolByName(context.tools, 'add_shlanu_shopping_item').execute({
      name: 'חלב',
      quantity: '2',
    });

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(client.post).not.toHaveBeenCalled();
    expect(resultText(result)).toContain('cancelled');
  });

  it('adds a shopping item through the authenticated API after confirmation', async () => {
    const context = collectingContext();
    stubPage('/app/shopping', context.modelContext);
    const client: WebMcpApiClient = {
      get: vi.fn(async () => ({ id: 'user-1' })),
      post: vi.fn(async () => ({ data: { id: 'item-1' } })),
      patch: vi.fn(),
    };
    const confirm = vi.fn(() => true);
    const refresh = vi.fn();
    registerAppWebMcpTools({ isAuthenticated: true, client, confirm, refresh });

    const result = await toolByName(context.tools, 'add_shlanu_shopping_item').execute({
      name: '  חלב  ',
      quantity: ' 2 ',
    });

    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('חלב (2)'));
    expect(client.post).toHaveBeenCalledWith('/api/v1/shopping', {
      name: 'חלב',
      quantity: '2',
    });
    expect(refresh).toHaveBeenCalledWith('shopping');
    expect(resultText(result)).toContain('item-1');
  });

  it('updates and completes a task after showing its current title only in confirmation', async () => {
    const context = collectingContext();
    stubPage('/app/tasks', context.modelContext);
    const client: WebMcpApiClient = {
      get: vi.fn(async (path: string) =>
        path === '/api/v1/auth/me'
          ? { id: 'user-1' }
          : { data: { id: 'task-9', title: 'כותרת קיימת של המשפחה' } },
      ),
      post: vi.fn(),
      patch: vi.fn(async () => ({ data: { id: 'task-9', status: 'COMPLETED' } })),
    };
    const confirm = vi.fn(() => true);
    const refresh = vi.fn();
    registerAppWebMcpTools({ isAuthenticated: true, client, confirm, refresh });

    const result = await toolByName(context.tools, 'update_shlanu_task').execute({
      taskId: 'task-9',
      status: 'COMPLETED',
      priority: 'LOW',
      description: null,
    });

    expect(client.get).toHaveBeenCalledWith('/api/v1/tasks/task-9');
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining('כותרת קיימת של המשפחה'),
    );
    expect(client.patch).toHaveBeenCalledWith('/api/v1/tasks/task-9', {
      description: null,
      status: 'COMPLETED',
      priority: 'LOW',
    });
    expect(refresh).toHaveBeenCalledWith('tasks');
    expect(resultText(result)).toContain('COMPLETED');
    expect(resultText(result)).not.toContain('כותרת קיימת של המשפחה');
  });

  it('refuses execution after leaving /app, locking, or signing out', async () => {
    const context = collectingContext();
    const location = stubPage('/app', context.modelContext);
    let signedIn = true;
    const client: WebMcpApiClient = {
      get: vi.fn(async () => (signedIn ? { id: 'user-1' } : null)),
      post: vi.fn(),
      patch: vi.fn(),
    };
    const confirm = vi.fn(() => true);
    registerAppWebMcpTools({ isAuthenticated: true, client, confirm });
    const createTask = toolByName(context.tools, 'create_shlanu_task');

    location.pathname = '/login';
    await createTask.execute({ title: 'משימה' });
    location.pathname = '/app';
    setWebMcpAppAccessEnabled(false);
    await createTask.execute({ title: 'משימה' });
    setWebMcpAppAccessEnabled(true);
    signedIn = false;
    await createTask.execute({ title: 'משימה' });

    expect(confirm).not.toHaveBeenCalled();
    expect(client.post).not.toHaveBeenCalled();
  });

  it('rejects invalid writes before confirmation or API access', async () => {
    const context = collectingContext();
    stubPage('/app', context.modelContext);
    const client: WebMcpApiClient = {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
    };
    const confirm = vi.fn(() => true);
    registerAppWebMcpTools({ isAuthenticated: true, client, confirm });

    await toolByName(context.tools, 'create_shlanu_task').execute({ title: ' ' });
    await toolByName(context.tools, 'add_shlanu_shopping_item').execute({
      name: 'א'.repeat(121),
    });
    await toolByName(context.tools, 'update_shlanu_task').execute({ taskId: 'task-1' });
    await toolByName(context.tools, 'update_shlanu_task').execute({
      taskId: 'task-1',
      status: 'DONE',
    });

    expect(client.get).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(client.post).not.toHaveBeenCalled();
    expect(client.patch).not.toHaveBeenCalled();
  });

  it('registers app write tools through document.modelContext, not the navigator alias', () => {
    const documentContext = collectingContext();
    const navigatorContext = collectingContext();
    stubPage('/app/tasks', documentContext.modelContext, navigatorContext.modelContext);

    expect(registerAppWebMcpTools({ isAuthenticated: true })).toBe(true);
    expect(navigatorContext.tools).toEqual([]);
    expect(documentContext.tools).toHaveLength(3);
  });

  it('uses navigator.modelContext for app write tools only as a fallback', () => {
    const navigatorContext = collectingContext();
    stubPage('/app/tasks', undefined, navigatorContext.modelContext);

    expect(registerAppWebMcpTools({ isAuthenticated: true })).toBe(true);
    expect(navigatorContext.tools).toHaveLength(3);
  });

  it('keeps literal registerTool calls readable in the bundle source', () => {
    const source = ['publicTools.ts', 'appTools.ts']
      .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
      .join('\n');
    const calls = source.match(/modelContext\.registerTool\(\{\s*name: '[a-z_]+',\s*description: '/g);
    expect(calls).toHaveLength(7);
    expect(source).not.toContain('registerToolOnce');
    expect(source).not.toContain('getModelContext');
    for (const file of ['publicTools.ts', 'appTools.ts']) {
      const entryPoint = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(entryPoint.indexOf('document.modelContext')).toBeGreaterThanOrEqual(0);
      expect(entryPoint.indexOf('document.modelContext')).toBeLessThan(
        entryPoint.indexOf('navigator.modelContext'),
      );
    }
  });
});
