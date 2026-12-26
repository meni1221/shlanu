import { TOPICS, WEBMCP_API, WEBMCP_TEXT } from './constants';
import {
  getModelContext,
  isPublicPath,
  readOnlyAnnotations,
  registerToolOnce,
  text,
} from './modelContext';

export const registerWebMcpTools = (
  navigate: (path: string) => void = (path) => window.location.assign(path),
): boolean => {
  if (typeof window === 'undefined' || !isPublicPath(window.location.pathname)) return false;
  const modelContext = getModelContext();
  if (!modelContext) return false;

  registerToolOnce(modelContext, {
    name: 'open_shlanu_topic',
    description: WEBMCP_TEXT.openTopicDescription,
    annotations: readOnlyAnnotations,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        topic: {
          type: 'string',
          enum: Object.keys(TOPICS),
          description: WEBMCP_TEXT.openTopicInputDescription,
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

  registerToolOnce(modelContext, {
    name: 'list_shlanu_topics',
    description: WEBMCP_TEXT.listTopicsDescription,
    annotations: readOnlyAnnotations,
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    execute: async () =>
      text(
        Object.entries(TOPICS)
          .map(([key, topic]) => WEBMCP_TEXT.topicLine(key, topic.title, topic.path))
          .join('\n'),
      ),
  });

  registerToolOnce(modelContext, {
    name: 'ask_shlanu',
    description: WEBMCP_TEXT.askDescription,
    annotations: readOnlyAnnotations,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        question: {
          type: 'string',
          minLength: 1,
          description: WEBMCP_TEXT.askInputDescription,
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

  registerToolOnce(modelContext, {
    name: 'open_shlanu_app',
    description: WEBMCP_TEXT.openAppDescription,
    annotations: readOnlyAnnotations,
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    execute: async () => {
      navigate('/app');
      return text(WEBMCP_TEXT.openedApp);
    },
  });

  return true;
};
