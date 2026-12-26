import { api } from '../api';
import { queryClient } from '../queryClient';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  WEBMCP_API,
  WEBMCP_LIMITS,
  WEBMCP_TEXT,
} from './constants';
import {
  getModelContext,
  isAppPath,
  registerToolOnce,
  text,
  writeAnnotations,
} from './modelContext';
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
  const modelContext = getModelContext();
  if (!modelContext) return false;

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

  registerToolOnce(modelContext, {
    name: 'create_shlanu_task',
    description: WEBMCP_TEXT.createTaskDescription,
    annotations: writeAnnotations,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: {
          type: 'string',
          minLength: 1,
          maxLength: WEBMCP_LIMITS.taskTitle,
          description: WEBMCP_TEXT.taskTitleInputDescription,
        },
        description: {
          type: 'string',
          maxLength: WEBMCP_LIMITS.taskDescription,
          description: WEBMCP_TEXT.taskDescriptionInputDescription,
        },
        priority: {
          type: 'string',
          enum: [...TASK_PRIORITIES],
          description: WEBMCP_TEXT.taskPriorityInputDescription,
        },
        category: {
          type: 'string',
          maxLength: WEBMCP_LIMITS.taskCategory,
          description: WEBMCP_TEXT.taskCategoryInputDescription,
        },
        dueAt: {
          type: 'string',
          format: 'date-time',
          description: WEBMCP_TEXT.taskDueAtInputDescription,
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

  registerToolOnce(modelContext, {
    name: 'add_shlanu_shopping_item',
    description: WEBMCP_TEXT.addShoppingItemDescription,
    annotations: writeAnnotations,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        name: {
          type: 'string',
          minLength: 1,
          maxLength: WEBMCP_LIMITS.shoppingName,
          description: WEBMCP_TEXT.shoppingNameInputDescription,
        },
        quantity: {
          type: 'string',
          maxLength: WEBMCP_LIMITS.shoppingQuantity,
          description: WEBMCP_TEXT.shoppingQuantityInputDescription,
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

  registerToolOnce(modelContext, {
    name: 'update_shlanu_task',
    description: WEBMCP_TEXT.updateTaskDescription,
    annotations: writeAnnotations,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        taskId: {
          type: 'string',
          minLength: 1,
          maxLength: WEBMCP_LIMITS.taskId,
          description: WEBMCP_TEXT.taskIdInputDescription,
        },
        title: {
          type: 'string',
          minLength: 1,
          maxLength: WEBMCP_LIMITS.taskTitle,
          description: WEBMCP_TEXT.taskTitleInputDescription,
        },
        description: {
          type: ['string', 'null'],
          maxLength: WEBMCP_LIMITS.taskDescription,
          description: WEBMCP_TEXT.taskDescriptionInputDescription,
        },
        status: {
          type: 'string',
          enum: [...TASK_STATUSES],
          description: WEBMCP_TEXT.taskStatusInputDescription,
        },
        priority: {
          type: 'string',
          enum: [...TASK_PRIORITIES],
          description: WEBMCP_TEXT.taskPriorityInputDescription,
        },
        category: {
          type: ['string', 'null'],
          maxLength: WEBMCP_LIMITS.taskCategory,
          description: WEBMCP_TEXT.taskCategoryInputDescription,
        },
        dueAt: {
          type: ['string', 'null'],
          format: 'date-time',
          description: WEBMCP_TEXT.taskDueAtInputDescription,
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
