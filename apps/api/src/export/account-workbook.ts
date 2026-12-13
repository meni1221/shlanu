import type { AccountService } from '../modules/settings/account.service';
import {
  babyLogTypeLabel,
  budgetPeriodLabel,
  dateCell,
  memberRoleLabel,
  notificationTypeLabel,
  taskPriorityLabel,
  taskStatusLabel,
  textCell,
} from './labels';
import { addSheet, createWorkbook, toXlsxBuffer } from './xlsx';

/** Exactly what `AccountService.export` hands over, so both stay in step. */
export type AccountExport = Awaited<ReturnType<AccountService['export']>>;

const yesNo = (value: boolean | undefined): string => (value ? 'כן' : 'לא');

/**
 * The account download: one workbook, one sheet per kind of data.
 *
 * It is the same data the JSON export used to contain, laid out for reading
 * instead of for a program: Hebrew headers, dates a person recognises and a
 * separate sheet for every list, so opening it in Excel is the end of the work.
 */
export const buildAccountWorkbook = async (exported: AccountExport): Promise<Buffer> => {
  const workbook = createWorkbook();
  const { account, family, members, data } = exported;

  addSheet(workbook, 'החשבון', {
    columns: [
      { header: 'שדה', key: 'field', width: 26 },
      { header: 'ערך', key: 'value', width: 46 },
    ],
    rows: [
      { field: 'שם', value: textCell(account.displayName) },
      { field: 'אימייל', value: textCell(account.email) },
      { field: 'שפה', value: account.preferredLocale === 'he' ? 'עברית' : textCell(account.preferredLocale) },
      { field: 'אזור זמן', value: textCell(account.timezone) },
      { field: 'נוצר ב', value: dateCell(account.createdAt) },
      { field: 'הקובץ נוצר ב', value: dateCell(exported.generatedAt) },
    ],
  });

  if (family) {
    addSheet(workbook, 'המשפחה', {
      columns: [
        { header: 'שדה', key: 'field', width: 26 },
        { header: 'ערך', key: 'value', width: 46 },
      ],
      rows: [
        { field: 'שם המשפחה', value: textCell(family.name) },
        { field: 'מטבע ברירת מחדל', value: textCell(family.defaultCurrency) },
        { field: 'אזור זמן', value: textCell(family.timezone) },
      ],
    });
  }

  addSheet(workbook, 'חברי המשפחה', {
    columns: [
      { header: 'שם', key: 'name', width: 28 },
      { header: 'אימייל', key: 'email', width: 32 },
      { header: 'הרשאה', key: 'role', width: 18 },
      { header: 'הצטרף/ה ב', key: 'joinedAt', width: 16, format: 'date' },
    ],
    rows: members.map((member) => ({
      name: textCell(member.displayName),
      email: textCell(member.email),
      role: memberRoleLabel(member.role),
      joinedAt: dateCell(member.joinedAt),
    })),
  });

  addSheet(workbook, 'משימות', {
    columns: [
      { header: 'כותרת', key: 'title', width: 34 },
      { header: 'תיאור', key: 'description', width: 42 },
      { header: 'סטטוס', key: 'status', width: 14 },
      { header: 'עדיפות', key: 'priority', width: 12 },
      { header: 'קטגוריה', key: 'category', width: 16 },
      { header: 'מועד יעד', key: 'dueAt', width: 16, format: 'date' },
      { header: 'הושלמה ב', key: 'completedAt', width: 16, format: 'date' },
      { header: 'נוצרה ב', key: 'createdAt', width: 16, format: 'date' },
    ],
    rows: data.tasks.map((task) => ({
      title: textCell(task.title),
      description: textCell(task.description),
      status: taskStatusLabel(task.status),
      priority: taskPriorityLabel(task.priority),
      category: textCell(task.category),
      dueAt: dateCell(task.dueAt),
      completedAt: dateCell(task.completedAt),
      createdAt: dateCell(task.createdAt),
    })),
  });

  addSheet(workbook, 'יומן', {
    columns: [
      { header: 'כותרת', key: 'title', width: 34 },
      { header: 'תיאור', key: 'description', width: 42 },
      { header: 'התחלה', key: 'startsAt', width: 18, format: 'datetime' },
      { header: 'סיום', key: 'endsAt', width: 18, format: 'datetime' },
      { header: 'כל היום', key: 'isAllDay', width: 12 },
      { header: 'מיקום', key: 'location', width: 24 },
      { header: 'קטגוריה', key: 'category', width: 16 },
    ],
    rows: data.events.map((event) => ({
      title: textCell(event.title),
      description: textCell(event.description),
      startsAt: dateCell(event.startsAt),
      endsAt: dateCell(event.endsAt),
      isAllDay: yesNo(event.isAllDay),
      location: textCell(event.location),
      category: textCell(event.category),
    })),
  });

  addSheet(workbook, 'תקציבים', {
    columns: [
      { header: 'שם', key: 'name', width: 30 },
      { header: 'סכום', key: 'amount', width: 16, format: 'currency' },
      { header: 'מטבע', key: 'currency', width: 10 },
      { header: 'מחזור', key: 'period', width: 14 },
    ],
    rows: data.budgets.map((budget) => ({
      name: textCell(budget.name),
      amount: budget.amount,
      currency: textCell(budget.currency),
      period: budgetPeriodLabel(budget.period),
    })),
  });

  addSheet(workbook, 'הוצאות', {
    columns: [
      { header: 'תאריך', key: 'occurredAt', width: 14, format: 'date' },
      { header: 'קטגוריה', key: 'category', width: 18 },
      { header: 'תיאור', key: 'description', width: 42 },
      { header: 'סכום', key: 'amount', width: 16, format: 'currency' },
      { header: 'מטבע', key: 'currency', width: 10 },
    ],
    rows: [...data.expenses]
      .sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime())
      .map((expense) => ({
        occurredAt: dateCell(expense.occurredAt),
        category: textCell(expense.category),
        description: textCell(expense.description),
        amount: expense.amount,
        currency: textCell(expense.currency),
      })),
  });

  const babyNames = new Map(
    data.babyProfiles.map((profile) => [String(profile._id), profile.displayName])
  );

  addSheet(workbook, 'שגרת התינוק', {
    columns: [
      { header: 'תינוק/ת', key: 'baby', width: 20 },
      { header: 'סוג', key: 'type', width: 14 },
      { header: 'מתי', key: 'occurredAt', width: 18, format: 'datetime' },
      { header: 'עד', key: 'endedAt', width: 18, format: 'datetime' },
      { header: 'הערה', key: 'note', width: 40 },
    ],
    rows: data.babyLogs.map((log) => ({
      baby: textCell(babyNames.get(String(log.babyProfileId))),
      type: babyLogTypeLabel(log.type),
      occurredAt: dateCell(log.occurredAt),
      endedAt: dateCell(log.endedAt),
      note: textCell(log.note),
    })),
  });

  addSheet(workbook, 'התראות', {
    columns: [
      { header: 'כותרת', key: 'title', width: 30 },
      { header: 'תוכן', key: 'message', width: 46 },
      { header: 'סוג', key: 'type', width: 18 },
      { header: 'נקראה', key: 'read', width: 12 },
      { header: 'נוצרה ב', key: 'createdAt', width: 18, format: 'datetime' },
    ],
    rows: data.notifications.map((notification) => ({
      title: textCell(notification.title),
      message: textCell(notification.message),
      type: notificationTypeLabel(notification.type),
      read: yesNo(Boolean(notification.readAt)),
      createdAt: dateCell(notification.createdAt),
    })),
  });

  return toXlsxBuffer(workbook);
};
