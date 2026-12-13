import { dateCell, textCell } from './labels';
import { addSheet, createWorkbook, toXlsxBuffer } from './xlsx';

export interface ExportableCycle {
  start: string;
  end: string;
  startDay: number;
  isManuallyReset: boolean;
}

export interface ExportableExpense {
  id: string;
  amount: number;
  currency: string;
  category: string;
  description?: string;
  occurredAt: Date;
}

export interface ExpensesExport {
  familyName: string;
  currency: string;
  timeZone: string;
  cycle: ExportableCycle;
  expenses: ExportableExpense[];
}

interface CategoryTotal {
  category: string;
  count: number;
  total: number;
}

const sumByCategory = (expenses: ExportableExpense[]): CategoryTotal[] => {
  const totals = new Map<string, CategoryTotal>();

  for (const expense of expenses) {
    const category = expense.category || 'ללא קטגוריה';
    const current = totals.get(category) ?? { category, count: 0, total: 0 };
    current.count += 1;
    current.total += expense.amount;
    totals.set(category, current);
  }

  return [...totals.values()].sort((a, b) => b.total - a.total);
};

const formatDate = (value: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('he-IL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone,
  }).format(value);

/**
 * The budget page's "ייצוא לאקסל": the running cycle's expenses, with the
 * numbers a person opens the file to check — the total, the count and where
 * the money went by category.
 */
export const buildExpensesWorkbook = async ({
  familyName,
  currency,
  timeZone,
  cycle,
  expenses,
}: ExpensesExport): Promise<Buffer> => {
  const workbook = createWorkbook();
  const start = new Date(cycle.start);
  const end = new Date(cycle.end);
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const byCategory = sumByCategory(expenses);

  addSheet(workbook, 'סיכום', {
    columns: [
      { header: 'שדה', key: 'field', width: 26 },
      { header: 'ערך', key: 'value', width: 46 },
    ],
    rows: [
      { field: 'משפחה', value: textCell(familyName) },
      { field: 'מטבע', value: textCell(currency) },
      { field: 'תחילת המחזור', value: formatDate(start, timeZone) },
      { field: 'סיום המחזור', value: formatDate(end, timeZone) },
      { field: 'יום איפוס', value: cycle.startDay },
      { field: 'אופס ידנית', value: cycle.isManuallyReset ? 'כן' : 'לא' },
      { field: 'מספר הוצאות', value: expenses.length },
      { field: 'סה״כ הוצאות', value: total },
    ],
  });

  addSheet(workbook, 'הוצאות', {
    columns: [
      { header: 'תאריך', key: 'occurredAt', width: 14, format: 'date' },
      { header: 'קטגוריה', key: 'category', width: 18 },
      { header: 'תיאור', key: 'description', width: 42 },
      { header: 'סכום', key: 'amount', width: 16, format: 'currency' },
      { header: 'מטבע', key: 'currency', width: 10 },
    ],
    rows: expenses.map((expense) => ({
      occurredAt: dateCell(expense.occurredAt),
      category: textCell(expense.category),
      description: textCell(expense.description),
      amount: expense.amount,
      currency: textCell(expense.currency),
    })),
    total: {
      label: `סה״כ (${expenses.length} הוצאות)`,
      values: { amount: total },
    },
  });

  addSheet(workbook, 'לפי קטגוריה', {
    columns: [
      { header: 'קטגוריה', key: 'category', width: 24 },
      { header: 'מספר הוצאות', key: 'count', width: 14, format: 'number' },
      { header: 'סה״כ', key: 'total', width: 18, format: 'currency' },
    ],
    rows: byCategory.map((row) => ({
      category: row.category,
      count: row.count,
      total: row.total,
    })),
    total: { label: 'סה״כ', values: { total } },
  });

  return toXlsxBuffer(workbook);
};
