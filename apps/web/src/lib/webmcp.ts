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
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', enum: Object.keys(TOPICS) },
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
    name: 'open_shlanu_app',
    description:
      'Open the Shlanu app sign-in page so the person can sign in themselves. Agents cannot sign in or access family data.',
    inputSchema: { type: 'object', properties: {} },
    execute: async () => {
      navigate('/app');
      return text('Opened https://shlanu.com/app for the person to sign in.');
    },
  });

  return true;
};
