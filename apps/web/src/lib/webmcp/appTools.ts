import { api } from '../api';
import { queryClient } from '../queryClient';
import { WEBMCP_API, WEBMCP_TEXT } from './constants';
import { claimTool, isAppPath, text } from './modelContext';
import {
  isTaskStatus,
  parseAddShoppingItem,
  parseCreateTask,
  parseUpdateTask,
} from './parse';
import type { RegisterAppWebMcpToolsOptions, WebMcpApiClient } from './types';

let appAccessEnabled = false;

export const setWebMcpAppAccessEnabled = (enabled: boolean): void => {
  appAccessEnabled = enabled;
};

const errorText = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : String(error);

const recordId = (result: unknown): string | undefined => {
  if (typeof result !== 'object' || result === null) return undefined;
  const data = (result as { data?: unknown }).data;
  if (typeof data !== 'object' || data === null) return undefined;
  const id = (data as { id?: unknown }).id;
  return typeof id === 'string' && id ? id : undefined;
};

const recordStatus = (result: unknown): string | undefined => {
  if (typeof result !== 'object' || result === null) return undefined;
  const data = (result as { data?: unknown }).data;
  if (typeof data !== 'object' || data === null) return undefined;
  const status = (data as { status?: unknown }).status;
  return isTaskStatus(status) ? status : undefined;
};

const defaultRefresh = (area: 'tasks' | 'shopping'): void => {
  void queryClient.invalidateQueries({ queryKey: [area] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
};

export const registerAppWebMcpTools = (options: RegisterAppWebMcpToolsOptions): boolean => {
  if (
    typeof window === 'undefined' ||
    !options.isAuthenticated ||
    !isAppPath(window.location.pathname)
  ) {
    return false;
  }
  const modelContext = document.modelContext?.registerTool
    ? document.modelContext
    : navigator.modelContext;
  if (!modelContext?.registerTool) return false;

  const client: WebMcpApiClient = options.client ?? api;
  const confirm = options.confirm ?? ((message: string) => window.confirm(message));
  const refresh = options.refresh ?? defaultRefresh;

  const ensureAppAccess = async (): Promise<boolean> => {
    if (!appAccessEnabled || !isAppPath(window.location.pathname)) return false;
    try {
      const user = (await client.get(WEBMCP_API.authMe)) as { id?: unknown } | null;
      return typeof user?.id === 'string' && user.id.length > 0;
    } catch {
      return false;
    }
  };

  const confirmAction = (heading: string, summary: string[]): boolean =>
    confirm([`${heading}?`, ...summary].join('\n'));

  if (claimTool(modelContext, 'create_shlanu_task')) modelContext.registerTool({
    name: 'create_shlanu_task',
    description: 'Create a task in the signed-in user family through the authenticated app API. Available only inside /app; the user must confirm in the browser before anything is created.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description: 'Task title',
        },
        description: {
          type: 'string',
          maxLength: 5000,
          description: 'Optional task description',
        },
        priority: {
          type: 'string',
          enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
          description: 'Task priority: LOW, MEDIUM, HIGH or URGENT',
        },
        category: {
          type: 'string',
          maxLength: 120,
          description: 'Optional task category',
        },
        dueAt: {
          type: 'string',
          format: 'date-time',
          description: 'Optional due date-time in ISO 8601 format',
        },
      },
      required: ['title'],
    },
    execute: async (input) => {
      const parsed = parseCreateTask(input);
      if ('error' in parsed) return text(WEBMCP_TEXT.invalidInput(parsed.error));
      if (!(await ensureAppAccess())) return text(WEBMCP_TEXT.unavailable);
      if (!confirmAction(WEBMCP_TEXT.confirmCreateTask, parsed.value.summary)) {
        return text(WEBMCP_TEXT.cancelled);
      }
      try {
        const result = await client.post(WEBMCP_API.tasks, parsed.value.body);
        refresh('tasks');
        const id = recordId(result);
        return text(id ? WEBMCP_TEXT.createdTask(id) : WEBMCP_TEXT.createdTaskWithoutId);
      } catch (error) {
        return text(WEBMCP_TEXT.failed(errorText(error)));
      }
    },
  });

  if (claimTool(modelContext, 'add_shlanu_shopping_item')) modelContext.registerTool({
    name: 'add_shlanu_shopping_item',
    description: 'Add an item to the signed-in user shopping list through the authenticated app API. Available only inside /app; the user must confirm in the browser before anything is added.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          description: 'Shopping item name',
        },
        quantity: {
          type: 'string',
          maxLength: 40,
          description: 'Optional free-text quantity, for example 2, a pack, or 1 kg',
        },
      },
      required: ['name'],
    },
    execute: async (input) => {
      const parsed = parseAddShoppingItem(input);
      if ('error' in parsed) return text(WEBMCP_TEXT.invalidInput(parsed.error));
      if (!(await ensureAppAccess())) return text(WEBMCP_TEXT.unavailable);
      if (!confirmAction(WEBMCP_TEXT.confirmAddShoppingItem, parsed.value.summary)) {
        return text(WEBMCP_TEXT.cancelled);
      }
      try {
        const result = await client.post(WEBMCP_API.shopping, parsed.value.body);
        refresh('shopping');
        const id = recordId(result);
        return text(
          id ? WEBMCP_TEXT.addedShoppingItem(id) : WEBMCP_TEXT.addedShoppingItemWithoutId,
        );
      } catch (error) {
        return text(WEBMCP_TEXT.failed(errorText(error)));
      }
    },
  });

  if (claimTool(modelContext, 'update_shlanu_task')) modelContext.registerTool({
    name: 'update_shlanu_task',
    description: 'Update or move an existing Shlanu task by id, including marking it COMPLETED, through the authenticated app API. Available only inside /app; the user must confirm in the browser before anything changes.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        taskId: {
          type: 'string',
          minLength: 1,
          maxLength: 128,
          description: 'Id of an existing task in the signed-in user family',
        },
        title: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description: 'Task title',
        },
        description: {
          type: ['string', 'null'],
          maxLength: 5000,
          description: 'Optional task description',
        },
        status: {
          type: 'string',
          enum: ['OPEN', 'IN_PROGRESS', 'COMPLETED'],
          description: 'New task status: OPEN, IN_PROGRESS or COMPLETED',
        },
        priority: {
          type: 'string',
          enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
          description: 'Task priority: LOW, MEDIUM, HIGH or URGENT',
        },
        category: {
          type: ['string', 'null'],
          maxLength: 120,
          description: 'Optional task category',
        },
        dueAt: {
          type: ['string', 'null'],
          format: 'date-time',
          description: 'Optional due date-time in ISO 8601 format',
        },
      },
      required: ['taskId'],
      anyOf: [
        { required: ['title'] },
        { required: ['description'] },
        { required: ['status'] },
        { required: ['priority'] },
        { required: ['category'] },
        { required: ['dueAt'] },
      ],
    },
    execute: async (input) => {
      const parsed = parseUpdateTask(input);
      if ('error' in parsed) return text(WEBMCP_TEXT.invalidInput(parsed.error));
      if (!(await ensureAppAccess())) return text(WEBMCP_TEXT.unavailable);

      let currentTitle: string;
      try {
        const current = (await client.get(
          `${WEBMCP_API.tasks}/${encodeURIComponent(parsed.value.taskId)}`,
        )) as { data?: { title?: unknown } };
        if (typeof current.data?.title !== 'string' || !current.data.title) {
          return text(WEBMCP_TEXT.failed(WEBMCP_TEXT.invalidInput('taskId')));
        }
        currentTitle = current.data.title;
      } catch (error) {
        return text(WEBMCP_TEXT.failed(errorText(error)));
      }

      if (
        !confirmAction(WEBMCP_TEXT.confirmUpdateTask, [
          `"${currentTitle}"`,
          ...parsed.value.summary,
        ])
      ) {
        return text(WEBMCP_TEXT.cancelled);
      }

      try {
        const result = await client.patch(
          `${WEBMCP_API.tasks}/${encodeURIComponent(parsed.value.taskId)}`,
          parsed.value.body,
        );
        refresh('tasks');
        return text(
          WEBMCP_TEXT.updatedTask(
            recordId(result) ?? parsed.value.taskId,
            recordStatus(result),
          ),
        );
      } catch (error) {
        return text(WEBMCP_TEXT.failed(errorText(error)));
      }
    },
  });

  appAccessEnabled = true;
  return true;
};
