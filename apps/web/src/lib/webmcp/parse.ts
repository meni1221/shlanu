import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  WEBMCP_LIMITS,
  WEBMCP_TEXT,
} from './constants';

type Parsed<T> = { value: T } | { error: string };

const cleanRequired = (
  input: Record<string, unknown>,
  field: string,
  maxLength: number,
): string | null => {
  const value = input[field];
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned && cleaned.length <= maxLength ? cleaned : null;
};

const cleanOptional = (
  input: Record<string, unknown>,
  field: string,
  maxLength: number,
): string | undefined | null => {
  const value = input[field];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  if (!cleaned) return undefined;
  return cleaned.length <= maxLength ? cleaned : null;
};

const cleanNullable = (
  input: Record<string, unknown>,
  field: string,
  maxLength: number,
): { present: boolean; value?: string | null } | null => {
  if (!(field in input) || input[field] === undefined) return { present: false };
  if (input[field] === null) return { present: true, value: null };
  const cleaned = cleanOptional(input, field, maxLength);
  if (cleaned === null) return null;
  return { present: true, value: cleaned ?? null };
};

const parseDueAt = (value: unknown): string | undefined | null => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const parseNullableDueAt = (
  input: Record<string, unknown>,
): { present: boolean; value?: string | null } | null => {
  if (!('dueAt' in input) || input.dueAt === undefined) return { present: false };
  if (input.dueAt === null) return { present: true, value: null };
  const dueAt = parseDueAt(input.dueAt);
  return dueAt ? { present: true, value: dueAt } : null;
};

const isTaskPriority = (value: unknown): value is (typeof TASK_PRIORITIES)[number] =>
  typeof value === 'string' && TASK_PRIORITIES.includes(value as (typeof TASK_PRIORITIES)[number]);

export const isTaskStatus = (value: unknown): value is (typeof TASK_STATUSES)[number] =>
  typeof value === 'string' && TASK_STATUSES.includes(value as (typeof TASK_STATUSES)[number]);

export interface CreateTaskRequest {
  body: Record<string, unknown>;
  summary: string[];
}

export const parseCreateTask = (input: Record<string, unknown>): Parsed<CreateTaskRequest> => {
  const title = cleanRequired(input, 'title', WEBMCP_LIMITS.taskTitle);
  if (!title) return { error: 'title' };
  const description = cleanOptional(input, 'description', WEBMCP_LIMITS.taskDescription);
  if (description === null) return { error: 'description' };
  const category = cleanOptional(input, 'category', WEBMCP_LIMITS.taskCategory);
  if (category === null) return { error: 'category' };
  const priority = input.priority === undefined ? 'MEDIUM' : input.priority;
  if (!isTaskPriority(priority)) return { error: 'priority' };
  const dueAt = parseDueAt(input.dueAt);
  if (dueAt === null) return { error: 'dueAt' };

  const body: Record<string, unknown> = { title, priority };
  const summary = [`${WEBMCP_TEXT.fieldTaskTitle}: ${title}`];
  if (description) {
    body.description = description;
    summary.push(`${WEBMCP_TEXT.fieldDescription}: ${description}`);
  }
  summary.push(`${WEBMCP_TEXT.fieldPriority}: ${WEBMCP_TEXT.priorityLabels[priority]}`);
  if (category) {
    body.category = category;
    summary.push(`${WEBMCP_TEXT.fieldCategory}: ${category}`);
  }
  if (dueAt) {
    body.dueAt = dueAt;
    summary.push(`${WEBMCP_TEXT.fieldDueAt}: ${new Date(dueAt).toLocaleString()}`);
  }
  return { value: { body, summary } };
};

export interface AddShoppingItemRequest {
  body: Record<string, unknown>;
  summary: string[];
}

export const parseAddShoppingItem = (
  input: Record<string, unknown>,
): Parsed<AddShoppingItemRequest> => {
  const name = cleanRequired(input, 'name', WEBMCP_LIMITS.shoppingName);
  if (!name) return { error: 'name' };
  const quantity = cleanOptional(input, 'quantity', WEBMCP_LIMITS.shoppingQuantity);
  if (quantity === null) return { error: 'quantity' };
  const body: Record<string, unknown> = { name };
  if (quantity) body.quantity = quantity;
  return { value: { body, summary: [quantity ? `${name} (${quantity})` : name] } };
};

export interface UpdateTaskRequest {
  taskId: string;
  body: Record<string, unknown>;
  summary: string[];
}

export const parseUpdateTask = (input: Record<string, unknown>): Parsed<UpdateTaskRequest> => {
  const taskId = cleanRequired(input, 'taskId', WEBMCP_LIMITS.taskId);
  if (!taskId) return { error: 'taskId' };

  const body: Record<string, unknown> = {};
  const summary: string[] = [];

  if ('title' in input && input.title !== undefined) {
    const title = cleanRequired(input, 'title', WEBMCP_LIMITS.taskTitle);
    if (!title) return { error: 'title' };
    body.title = title;
    summary.push(`${WEBMCP_TEXT.fieldTaskTitle}: ${title}`);
  }

  const description = cleanNullable(input, 'description', WEBMCP_LIMITS.taskDescription);
  if (!description) return { error: 'description' };
  if (description.present) {
    body.description = description.value;
    summary.push(
      `${WEBMCP_TEXT.fieldDescription}: ${description.value ?? WEBMCP_TEXT.clearedValue}`,
    );
  }

  if ('status' in input && input.status !== undefined) {
    if (!isTaskStatus(input.status)) return { error: 'status' };
    body.status = input.status;
    summary.push(WEBMCP_TEXT.statusLabels[input.status]);
  }

  if ('priority' in input && input.priority !== undefined) {
    if (!isTaskPriority(input.priority)) return { error: 'priority' };
    body.priority = input.priority;
    summary.push(
      `${WEBMCP_TEXT.fieldPriority}: ${WEBMCP_TEXT.priorityLabels[input.priority]}`,
    );
  }

  const category = cleanNullable(input, 'category', WEBMCP_LIMITS.taskCategory);
  if (!category) return { error: 'category' };
  if (category.present) {
    body.category = category.value;
    summary.push(`${WEBMCP_TEXT.fieldCategory}: ${category.value ?? WEBMCP_TEXT.clearedValue}`);
  }

  const dueAt = parseNullableDueAt(input);
  if (!dueAt) return { error: 'dueAt' };
  if (dueAt.present) {
    body.dueAt = dueAt.value;
    summary.push(
      `${WEBMCP_TEXT.fieldDueAt}: ${dueAt.value ? new Date(dueAt.value).toLocaleString() : WEBMCP_TEXT.clearedValue}`,
    );
  }

  if (Object.keys(body).length === 0) return { error: 'update' };
  return { value: { taskId, body, summary } };
};
