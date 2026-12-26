/**
 * WebMCP tools for browser agents, public pages only.
 *
 * Registers read-only navigation tools through `document.modelContext`
 * (with `navigator.modelContext` as a trailing compatibility fallback) so
 * an agent in the browser can open Shlanu's public information pages and
 * articles. Nothing here touches account or family data: the tools only
 * navigate to public URLs, and registration is skipped inside /app and on
 * sign-in/invite screens.
 */

interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  execute: (input: Record<string, unknown>) => Promise<{ content: Array<{ type: 'text'; text: string }> }>;
}

interface ModelContext {
  registerTool: (tool: ModelContextTool) => void;
}

const PUBLIC_PATHS = new Set(['/', '/privacy', '/terms', '/accessibility']);

export const isPublicPath = (pathname: string): boolean =>
  PUBLIC_PATHS.has(pathname.replace(/\/+$/, '') || '/');

const TOPICS: Record<string, { path: string; title: string }> = {
  organizer: { path: '/family-organizer', title: 'אפליקציה לניהול משפחה' },
  tasks: { path: '/family-tasks', title: 'משימות משותפות למשפחה' },
  calendar: { path: '/family-calendar', title: 'יומן משפחתי משותף' },
  budget: { path: '/family-budget', title: 'תקציב משפחתי' },
  baby: { path: '/baby-tracking', title: 'מעקב תינוק' },
  shopping: { path: '/family-shopping', title: 'רשימת קניות משותפת' },
  roommates: { path: '/roommates', title: 'ניהול דירת שותפים' },
  articles: { path: '/articles', title: 'מאמרים על ניהול משפחה ובית' },
};

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] });

export const registerWebMcpTools = (
  navigate: (path: string) => void = (path) => window.location.assign(path),
): boolean => {
  if (typeof window === 'undefined' || !isPublicPath(window.location.pathname)) return false;

  const doc = document as Document & { modelContext?: ModelContext };
  const nav = navigator as Navigator & { modelContext?: ModelContext };
  const modelContext = doc.modelContext ?? nav.modelContext;
  if (!modelContext?.registerTool) return false;

  modelContext.registerTool({
    name: 'open_shlanu_topic',
    description:
      'Open a public Shlanu information page about a topic: organizer, tasks, calendar, budget, baby, shopping, roommates or articles. Read-only; no account data.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        topic: {
          type: 'string',
          enum: Object.keys(TOPICS),
          description: 'Public topic page to open: organizer, tasks, calendar, budget, baby, shopping, roommates or articles.',
        },
      },
      required: ['topic'],
    },
    execute: async (input) => {
      const topic = TOPICS[String(input.topic)];
      if (!topic) return text(`Unknown topic. Use one of: ${Object.keys(TOPICS).join(', ')}`);
      navigate(topic.path);
      return text(`Opened ${topic.title}: https://shlanu.com${topic.path}`);
    },
  });

  modelContext.registerTool({
    name: 'list_shlanu_topics',
    description:
      'List the public Shlanu information topics an agent can open: organizer, tasks, calendar, budget, baby, shopping, roommates, articles. Read-only.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    execute: async () =>
      text(
        Object.entries(TOPICS)
          .map(([key, topic]) => `${key}: ${topic.title} — https://shlanu.com${topic.path}`)
          .join('\n'),
      ),
  });

  modelContext.registerTool({
    name: 'ask_shlanu',
    description:
      'Ask a question about Shlanu and get an answer from public product content only (POST /ask). No account or family data is ever returned.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        question: { type: 'string', minLength: 1, description: 'Question in Hebrew or English about Shlanu public content' },
      },
      required: ['question'],
    },
    execute: async (input) => {
      try {
        const response = await fetch('/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: { text: String(input.question ?? '') } }),
        });
        const data = (await response.json()) as { answer?: string };
        return text(data.answer ?? 'No answer available. See https://shlanu.com/llms.txt');
      } catch {
        return text('Could not reach /ask. See https://shlanu.com/llms.txt');
      }
    },
  });

  modelContext.registerTool({
    name: 'open_shlanu_app',
    description:
      'Open the Shlanu app sign-in page so the person can sign in themselves. Agents cannot sign in or access family data.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    execute: async () => {
      navigate('/app');
      return text('Opened https://shlanu.com/app for the person to sign in.');
    },
  });

  return true;
};
