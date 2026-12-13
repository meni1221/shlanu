import ExcelJS from 'exceljs';

/** A value an Excel cell can hold directly. */
export type CellValue = string | number | Date | null | undefined;

export type ColumnFormat = 'currency' | 'number' | 'date' | 'datetime';

export interface SheetColumn {
  header: string;
  key: string;
  width: number;
  format?: ColumnFormat;
}

export interface SheetOptions {
  columns: SheetColumn[];
  rows: Array<Record<string, CellValue>>;
  /** Shown merged across the sheet when there are no rows. */
  emptyText?: string;
  /** A bold closing row, usually a total. */
  total?: { label: string; values: Record<string, CellValue> };
}

const HEADER_FILL = 'FF21483C';
const HEADER_TEXT = 'FFFAF7F0';
const STRIPE_FILL = 'FFF6F2E8';
const MUTED_TEXT = 'FF6F7B73';
const BORDER_COLOR = 'FFE4DDCB';

const NUMBER_FORMATS: Record<ColumnFormat, string> = {
  currency: '#,##0.00',
  number: '#,##0',
  date: 'dd/mm/yyyy',
  datetime: 'dd/mm/yyyy hh:mm',
};

/**
 * One workbook for every download the app offers: Hebrew sheet names, a
 * right-to-left view, a frozen header row and the family's brand colours.
 */
export const createWorkbook = (): ExcelJS.Workbook => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'שלנו';
  workbook.created = new Date();
  workbook.modified = new Date();
  return workbook;
};

export const addSheet = (
  workbook: ExcelJS.Workbook,
  name: string,
  { columns, rows, emptyText = 'אין נתונים להצגה', total }: SheetOptions
): ExcelJS.Worksheet => {
  const sheet = workbook.addWorksheet(name, {
    views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = columns.map(({ header, key, width }) => ({ header, key, width }));

  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.font = { bold: true, color: { argb: HEADER_TEXT }, size: 12 };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
  headerRow.alignment = { horizontal: 'right', vertical: 'middle' };

  if (rows.length === 0) {
    sheet.addRow([emptyText]);
    sheet.mergeCells(2, 1, 2, columns.length);
    const emptyRow = sheet.getRow(2);
    emptyRow.alignment = { horizontal: 'center', vertical: 'middle' };
    emptyRow.font = { italic: true, color: { argb: MUTED_TEXT } };
    emptyRow.height = 24;
  } else {
    rows.forEach((row, index) => {
      const added = sheet.addRow(row);
      added.height = 22;
      added.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };

      if (index % 2 === 1) {
        added.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: STRIPE_FILL } };
      }
    });
  }

  for (const column of columns) {
    if (!column.format) continue;
    const sheetColumn = sheet.getColumn(column.key);
    sheetColumn.numFmt = NUMBER_FORMATS[column.format];
    sheetColumn.alignment = { horizontal: 'right' };
  }

  if (total) {
    const totalRow = sheet.addRow({ [columns[0].key]: total.label, ...total.values });
    totalRow.height = 24;
    totalRow.font = { bold: true };
    totalRow.alignment = { horizontal: 'right', vertical: 'middle' };
    totalRow.border = { top: { style: 'medium', color: { argb: BORDER_COLOR } } };
  }

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  return sheet;
};

export const toXlsxBuffer = async (workbook: ExcelJS.Workbook): Promise<Buffer> => {
  const data = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
};
