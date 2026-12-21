/** Scopes a personal API token may carry. Least privilege by default. */
export const AGENT_SCOPES = [
  'tasks:read',
  'tasks:write',
  'calendar:read',
  'shopping:read',
  'shopping:write',
  'budget:read',
] as const;

export type AgentScope = (typeof AGENT_SCOPES)[number];

export const isAgentScope = (value: unknown): value is AgentScope =>
  typeof value === 'string' && (AGENT_SCOPES as readonly string[]).includes(value);

/** Demo sandbox token: read-only, synthetic data, never touches a real family. */
export const SANDBOX_TOKEN = 'shlanu_sandbox_demo';
export const SANDBOX_SCOPES: AgentScope[] = ['tasks:read', 'calendar:read', 'shopping:read'];
