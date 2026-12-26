import { TOPICS, WEBMCP_API, WEBMCP_TEXT } from './constants';
import { claimTool, isPublicPath, text } from './modelContext';

export const registerWebMcpTools = (
  navigate: (path: string) => void = (path) => window.location.assign(path),
): boolean => {
  if (typeof window === 'undefined' || !isPublicPath(window.location.pathname)) return false;
  const modelContext = document.modelContext?.registerTool
    ? document.modelContext
    : navigator.modelContext;
  if (!modelContext?.registerTool) return false;

  if (claimTool(modelContext, 'open_shlanu_topic')) modelContext.registerTool({
    name: 'open_shlanu_topic',
    description: 'Open a public Shlanu information page about a topic: organizer, tasks, calendar, budget, baby, shopping, roommates or articles. Read-only; no account data.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        topic: {
          type: 'string',
          enum: ['organizer', 'tasks', 'calendar', 'budget', 'baby', 'shopping', 'roommates', 'articles'],
          description: 'Public topic page to open: organizer, tasks, calendar, budget, baby, shopping, roommates or articles.',
        },
      },
      required: ['topic'],
    },
    execute: async (input) => {
      const topic = TOPICS[String(input.topic)];
      if (!topic) return text(WEBMCP_TEXT.unknownTopic(Object.keys(TOPICS).join(', ')));
      navigate(topic.path);
      return text(WEBMCP_TEXT.openedTopic(topic.title, topic.path));
    },
  });

  if (claimTool(modelContext, 'list_shlanu_topics')) modelContext.registerTool({
    name: 'list_shlanu_topics',
    description: 'List the public Shlanu information topics an agent can open: organizer, tasks, calendar, budget, baby, shopping, roommates, articles. Read-only.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    execute: async () =>
      text(
        Object.entries(TOPICS)
          .map(([key, topic]) => WEBMCP_TEXT.topicLine(key, topic.title, topic.path))
          .join('\n'),
      ),
  });

  if (claimTool(modelContext, 'ask_shlanu')) modelContext.registerTool({
    name: 'ask_shlanu',
    description: 'Ask a question about Shlanu and get an answer from public product content only (POST /ask). No account or family data is ever returned.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        question: {
          type: 'string',
          minLength: 1,
          description: 'Question in Hebrew or English about Shlanu public content',
        },
      },
      required: ['question'],
    },
    execute: async (input) => {
      try {
        const response = await fetch(WEBMCP_API.ask, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: { text: String(input.question ?? '') } }),
        });
        const data = (await response.json()) as { answer?: string };
        return text(data.answer ?? WEBMCP_TEXT.noAnswer);
      } catch {
        return text(WEBMCP_TEXT.askUnavailable);
      }
    },
  });

  if (claimTool(modelContext, 'open_shlanu_app')) modelContext.registerTool({
    name: 'open_shlanu_app',
    description: 'Open the Shlanu app sign-in page so the person can sign in themselves. Agents cannot sign in or access family data.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    execute: async () => {
      navigate('/app');
      return text(WEBMCP_TEXT.openedApp);
    },
  });

  return true;
};
