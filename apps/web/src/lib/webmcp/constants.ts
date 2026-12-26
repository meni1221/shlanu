import { t } from '../i18n';

export const PUBLIC_PATHS = new Set(['/', '/privacy', '/terms', '/accessibility']);

export const TOPICS: Record<string, { path: string; title: string }> = {
  organizer: { path: '/family-organizer', title: 'אפליקציה לניהול משפחה' },
  tasks: { path: '/family-tasks', title: 'משימות משותפות למשפחה' },
  calendar: { path: '/family-calendar', title: 'יומן משפחתי משותף' },
  budget: { path: '/family-budget', title: 'תקציב משפחתי' },
  baby: { path: '/baby-tracking', title: 'מעקב תינוק' },
  shopping: { path: '/family-shopping', title: 'רשימת קניות משותפת' },
  roommates: { path: '/roommates', title: 'ניהול דירת שותפים' },
  articles: { path: '/articles', title: 'מאמרים על ניהול משפחה ובית' },
};

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export const TASK_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED'] as const;

export const WEBMCP_LIMITS = {
  taskId: 128,
  taskTitle: 500,
  taskDescription: 5000,
  taskCategory: 120,
  shoppingName: 120,
  shoppingQuantity: 40,
} as const;

export const WEBMCP_API = {
  ask: '/ask',
  authMe: '/api/v1/auth/me',
  tasks: '/api/v1/tasks',
  shopping: '/api/v1/shopping',
} as const;

export const WEBMCP_TEXT = {
  unknownTopic: (topics: string) => `Unknown topic. Use one of: ${topics}`,
  openedTopic: (title: string, path: string) => `Opened ${title}: https://shlanu.com${path}`,
  topicLine: (key: string, title: string, path: string) =>
    `${key}: ${title} — https://shlanu.com${path}`,
  noAnswer: 'No answer available. See https://shlanu.com/llms.txt',
  askUnavailable: 'Could not reach /ask. See https://shlanu.com/llms.txt',
  openedApp: 'Opened https://shlanu.com/app for the person to sign in.',
  unavailable:
    'This WebMCP write tool is available only inside /app while the user is signed in and the app is unlocked.',
  invalidInput: (field: string) => `Invalid ${field}. Nothing was changed.`,
  cancelled: 'The user cancelled the confirmation. Nothing was changed.',
  failed: (message: string) => `The action failed: ${message}. Nothing was changed by this tool.`,
  createdTask: (id: string) => `Created task ${id} with status OPEN.`,
  createdTaskWithoutId: 'Created the task with status OPEN.',
  addedShoppingItem: (id: string) => `Added shopping item ${id}.`,
  addedShoppingItemWithoutId: 'Added the shopping item.',
  updatedTask: (id: string, status?: string) =>
    status ? `Updated task ${id}; status is ${status}.` : `Updated task ${id}.`,
  confirmCreateTask: t('משימה חדשה'),
  confirmAddShoppingItem: t('הוספת פריט לרשימת הקניות'),
  confirmUpdateTask: t('עריכת משימה'),
  fieldTaskTitle: t('שם המשימה'),
  fieldDescription: t('תיאור'),
  fieldPriority: t('עדיפות'),
  fieldCategory: t('קטגוריה'),
  fieldDueAt: t('תאריך יעד'),
  clearedValue: '—',
  statusLabels: {
    OPEN: t('פתוחה'),
    IN_PROGRESS: t('בתהליך'),
    COMPLETED: t('הושלמה'),
  },
  priorityLabels: {
    LOW: t('נמוכה'),
    MEDIUM: t('בינונית'),
    HIGH: t('גבוהה'),
    URGENT: t('דחופה'),
  },
} as const;
