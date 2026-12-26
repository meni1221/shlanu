export interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    idempotentHint: boolean;
    openWorldHint: boolean;
  };
  execute: (
    input: Record<string, unknown>,
  ) => Promise<{ content: Array<{ type: 'text'; text: string }> }>;
}

export interface ModelContext {
  registerTool: (tool: ModelContextTool) => void;
}

declare global {
  interface Document {
    modelContext?: ModelContext;
  }

  interface Navigator {
    modelContext?: ModelContext;
  }
}

export interface WebMcpApiClient {
  get: (path: string) => Promise<unknown>;
  post: (path: string, body?: unknown) => Promise<unknown>;
  patch: (path: string, body?: unknown) => Promise<unknown>;
}

export interface RegisterAppWebMcpToolsOptions {
  isAuthenticated: boolean;
  confirm?: (message: string) => boolean;
  client?: WebMcpApiClient;
  refresh?: (area: 'tasks' | 'shopping') => void;
}
