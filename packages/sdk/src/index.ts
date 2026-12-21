/** Shlanu SDK (prepared structure, not published to npm yet).
 * Thin MCP client: personal API token from Shlanu Settings. */
export interface ShlanuClientOptions { token: string; baseUrl?: string }
export class ShlanuClient {
  constructor(private readonly opts: ShlanuClientOptions) {}
  async callTool<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    const res = await fetch(`${this.opts.baseUrl ?? 'https://shlanu.com'}/v1/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.opts.token}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    });
    if (!res.ok) throw new Error(`Shlanu MCP ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { result?: { structuredContent?: T } };
    return data.result?.structuredContent as T;
  }
  listTasks = (status?: 'open' | 'completed') => this.callTool('list_tasks', status ? { status } : {});
  createTask = (title: string) => this.callTool('create_task', { title });
  listEvents = () => this.callTool('list_events');
  listShopping = () => this.callTool('list_shopping');
  budgetSummary = () => this.callTool('budget_summary');
}
