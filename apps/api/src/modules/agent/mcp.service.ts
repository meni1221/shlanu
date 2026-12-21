import { Injectable } from '@nestjs/common';
import { TasksService } from '../tasks/tasks.service';
import { ShoppingService } from '../shopping/shopping.service';
import { CalendarService } from '../calendar/calendar.service';
import { BudgetService } from '../budget/budget.service';
import { AgentScope, SANDBOX_SCOPES, SANDBOX_TOKEN } from './agent.constants';
import { ApiTokensService, TokenPrincipal } from './api-tokens.service';

interface ToolDef {
  name: string;
  description: string;
  scope: AgentScope;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean };
}

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
const WR = { readOnlyHint: false, destructiveHint: false, idempotentHint: false };

export const MCP_TOOLS: ToolDef[] = [
  { name: 'list_tasks', description: 'List the family tasks (newest first). Optional status: open|completed.', scope: 'tasks:read', annotations: RO,
    inputSchema: { type: 'object', properties: { status: { type: 'string', enum: ['open', 'completed'] } } } },
  { name: 'create_task', description: 'Create a family task. Requires title.', scope: 'tasks:write', annotations: WR,
    inputSchema: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' }, dueAt: { type: 'string', format: 'date-time' } }, required: ['title'] } },
  { name: 'complete_task', description: 'Mark a family task as completed by id.', scope: 'tasks:write', annotations: WR,
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'list_events', description: 'List family calendar events in a range (ISO start/end; default next 7 days).', scope: 'calendar:read', annotations: RO,
    inputSchema: { type: 'object', properties: { start: { type: 'string', format: 'date-time' }, end: { type: 'string', format: 'date-time' } } } },
  { name: 'list_shopping', description: 'List the shared shopping list items.', scope: 'shopping:read', annotations: RO,
    inputSchema: { type: 'object', properties: {} } },
  { name: 'add_shopping_item', description: 'Add an item to the shared shopping list. Requires name.', scope: 'shopping:write', annotations: WR,
    inputSchema: { type: 'object', properties: { name: { type: 'string' }, quantity: { type: 'string' } }, required: ['name'] } },
  { name: 'budget_summary', description: 'Current household budget cycle summary by category and member.', scope: 'budget:read', annotations: RO,
    inputSchema: { type: 'object', properties: {} } },
];

const SANDBOX_DATA: Record<string, unknown> = {
  list_tasks: [{ id: 'demo-task-1', title: 'לקנות חלב (דמו)', status: 'OPEN' }],
  list_events: [{ id: 'demo-event-1', title: 'ארוחת ערב משפחתית (דמו)' }],
  list_shopping: [{ id: 'demo-item-1', name: 'חלב (דמו)', bought: false }],
};

const text = (value: unknown) => ({
  content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
});

/**
 * Minimal MCP server (Streamable HTTP, JSON-RPC 2.0) over the existing
 * business services. Every tool is scope-checked and family-isolated: the
 * family always comes from the token, never from tool arguments.
 */
@Injectable()
export class McpService {
  constructor(
    private readonly tokens: ApiTokensService,
    private readonly tasks: TasksService,
    private readonly shopping: ShoppingService,
    private readonly calendar: CalendarService,
    private readonly budget: BudgetService,
  ) {}

  async handle(body: unknown, bearer: string | undefined): Promise<{ status: number; payload: unknown }> {
    const req = (body ?? {}) as { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> };
    const id = req.id ?? null;
    const reply = (result: unknown) => ({ status: 200, payload: { jsonrpc: '2.0', id, result } });
    const error = (code: number, message: string, status = 200) => ({
      status, payload: { jsonrpc: '2.0', id, error: { code, message } },
    });

    if (req.method === 'initialize') {
      return reply({
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'shlanu', version: '1.0.0' },
        instructions:
          'Shlanu family tools. Authenticate with a personal API token (Bearer). ' +
          `Sandbox: use Bearer ${SANDBOX_TOKEN} for read-only demo data. ` +
          'Create a real token in Shlanu Settings. Docs: https://shlanu.com/developers',
      });
    }
    if (req.method === 'notifications/initialized' || req.method === 'ping') return reply({});
    if (req.method === 'tools/list') {
      return reply({ tools: MCP_TOOLS.map(({ scope: _scope, ...tool }) => tool) });
    }
    if (req.method !== 'tools/call') return error(-32601, `Method not found: ${req.method ?? ''}`);

    const name = String(req.params?.name ?? '');
    const args = (req.params?.arguments ?? {}) as Record<string, unknown>;
    const tool = MCP_TOOLS.find((t) => t.name === name);
    if (!tool) return error(-32602, `Unknown tool: ${name}`);

    if (bearer === SANDBOX_TOKEN) {
      if (!SANDBOX_SCOPES.includes(tool.scope)) {
        return error(-32001, 'Sandbox token is read-only demo data. Create a personal token for write access.', 403);
      }
      return reply(text(SANDBOX_DATA[name] ?? []));
    }

    const principal = await this.tokens.authenticate(bearer);
    if (!principal) return error(-32001, 'Unauthorized: a valid personal API token is required (Bearer).', 401);
    if (!principal.scopes.includes(tool.scope)) {
      return error(-32001, `Forbidden: token is missing scope ${tool.scope}.`, 403);
    }

    try {
      return reply(text(await this.call(tool.name, args, principal)));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Tool call failed';
      return reply({ ...text(message), isError: true });
    }
  }

  private async call(name: string, args: Record<string, unknown>, p: TokenPrincipal): Promise<unknown> {
    switch (name) {
      case 'list_tasks':
        return this.tasks.getFamilyTasks(p.familyId, {
          status: args.status === 'completed' ? 'completed' : args.status === 'open' ? 'open' : undefined,
        } as never);
      case 'create_task':
        return this.tasks.createTask(p.familyId, p.userId, {
          title: String(args.title ?? ''),
          description: args.description ? String(args.description) : undefined,
          dueAt: args.dueAt ? String(args.dueAt) : undefined,
        } as never);
      case 'complete_task':
        return this.tasks.updateTask(p.familyId, p.userId, String(args.id ?? ''), { status: 'COMPLETED' } as never);
      case 'list_events': {
        const start = args.start ? new Date(String(args.start)) : new Date();
        const end = args.end ? new Date(String(args.end)) : new Date(Date.now() + 7 * 24 * 3600 * 1000);
        return this.calendar.getEvents(p.familyId, start, end);
      }
      case 'list_shopping':
        return this.shopping.getFamilyItems(p.familyId);
      case 'add_shopping_item':
        return this.shopping.createItem(p.familyId, p.userId, {
          name: String(args.name ?? ''),
          quantity: args.quantity ? String(args.quantity) : undefined,
        } as never);
      case 'budget_summary':
        return this.budget.getSummary(p.familyId);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }
}
