/** Scopes a personal API token may carry. Least privilege by default. */
export const AGENT_SCOPES = [
  'tasks:read',
  'tasks:write',
  'calendar:read',
  'shopping:read',
  'shopping:write',
  'budget:read',
  'calendar:write',
  'budget:write',
  'baby:read',
  'baby:write',
  'family:read',
  'family:write',
  'notifications:read',
  'notifications:write',
  'profile:read',
  'profile:write',
] as const;

export type AgentScope = (typeof AGENT_SCOPES)[number];

export const isAgentScope = (value: unknown): value is AgentScope =>
  typeof value === 'string' && (AGENT_SCOPES as readonly string[]).includes(value);

/** Demo sandbox token: read-only, synthetic data, never touches a real family. */
export const SANDBOX_TOKEN = 'shlanu_sandbox_demo';
export const SANDBOX_SCOPES: AgentScope[] = [
  'tasks:read', 'calendar:read', 'shopping:read', 'budget:read',
  'baby:read', 'family:read', 'notifications:read', 'profile:read',
];

export const MCP_ORIGINAL_PATH_HEADER = 'x-shlanu-mcp-path';

export const MCP_RESOURCE_PATHS = ['/mcp', '/v1/mcp'] as const;

export const mcpResourcePath = (
  originalPath: string | undefined,
): (typeof MCP_RESOURCE_PATHS)[number] => (originalPath === '/mcp' ? '/mcp' : '/v1/mcp');
