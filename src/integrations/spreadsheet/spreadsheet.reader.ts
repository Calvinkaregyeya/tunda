import { Injectable } from '@nestjs/common';
import { CellValue, Workbook, Worksheet } from 'exceljs';
import { extname } from 'node:path';
import { Readable } from 'node:stream';
import { InvalidSpreadsheetError } from './spreadsheet.errors';

// What the reader needs from an upload. A Multer file has both.
export interface SpreadsheetFile {
  originalname: string;
  buffer: Buffer;
}

// One column the caller wants: what its cells hold, and whether every row
// needs one.
export interface Column {
  type: 'text' | 'number';
  required?: boolean;
}

export type Columns = Readonly<Record<string, Column>>;

type CellOf<C extends Column> = C['type'] extends 'number' ? number : string;

// The row type for a set of columns: required columns are always there,
// the others may be missing.
export type RowOf<C extends Columns> = {
  -readonly [K in keyof C as C[K]['required'] extends true ? K : never]: CellOf<C[K]>;
} & {
  -readonly [K in keyof C as C[K]['required'] extends true ? never : K]?: CellOf<C[K]>;
};

// More rows than this and the file is refused before any row is read.
export const MAX_ROWS = 500;

// Turns an uploaded .xlsx or .csv file into typed rows. It knows about file
// formats and cells, nothing about what the rows mean: the caller says which
// columns it wants and what each holds.
//
// Row 1 holds the headers. A header matches a column whatever its case, spaces,
// underscores or dashes, so "Selling price" and "selling_price" both match
// sellingPrice. Columns the caller didn't ask for are ignored, and so are empty
// rows. The first sheet is read; the others are ignored.
@Injectable()
export class SpreadsheetReader {
  async read<C extends Columns>(file: SpreadsheetFile, columns: C): Promise<RowOf<C>[]> {
    const sheet = await this.firstSheet(file);
    const positions = this.findColumns(sheet, columns);

    const dataRows = sheet.actualRowCount - 1;
    if (dataRows < 1) throw new InvalidSpreadsheetError(`${file.originalname} has no rows`);
    if (dataRows > MAX_ROWS) {
      throw new InvalidSpreadsheetError(
        `${file.originalname} has ${dataRows} rows; it can have at most ${MAX_ROWS}`,
      );
    }

    const rows: RowOf<C>[] = [];
    sheet.eachRow((row, line) => {
      if (line === 1) return;
      const cells = Object.entries(positions).map(
        ([key, position]) => [key, plain(row.getCell(position).value)] as const,
      );
      if (cells.every(([, value]) => isBlank(value))) return;

      const values: Record<string, string | number> = {};
      for (const [key, value] of cells) {
        const parsed = parseCell(value, columns[key], () => `Row ${line}, ${key}`);
        if (parsed !== undefined) values[key] = parsed;
      }
      rows.push(values as RowOf<C>);
    });
    return rows;
  }

  private async firstSheet(file: SpreadsheetFile): Promise<Worksheet> {
    const workbook = new Workbook();
    const format = extname(file.originalname).toLowerCase();
    try {
      if (format === '.xlsx') {
        await workbook.xlsx.load(file.buffer as unknown as ArrayBuffer);
      } else if (format === '.csv') {
        // Keep every cell as the text in the file. exceljs would otherwise
        // turn SKU 001 into the number 1 and some text into dates.
        await workbook.csv.read(Readable.from(file.buffer), {
          map: (cell: string) => (cell === '' ? null : cell),
        });
      } else {
        throw new InvalidSpreadsheetError(
          `${file.originalname} isn't a spreadsheet: upload a .xlsx or .csv file`,
        );
      }
    } catch (error) {
      if (error instanceof InvalidSpreadsheetError) throw error;
      throw new InvalidSpreadsheetError(`${file.originalname} could not be read as a ${format} file`);
    }

    const sheet = workbook.worksheets[0];
    if (!sheet) throw new InvalidSpreadsheetError(`${file.originalname} has no sheets`);
    return sheet;
  }

  // Where each wanted column is (1-based, as exceljs counts), from the headers.
  private findColumns(sheet: Worksheet, columns: Columns): Record<string, number> {
    const headers = new Map<string, number>();
    sheet.getRow(1).eachCell((cell, position) => {
      const header = plain(cell.value);
      if (!isBlank(header)) headers.set(normalise(String(header)), position);
    });

    const positions: Record<string, number> = {};
    const missing: string[] = [];
    for (const [key, column] of Object.entries(columns)) {
      const position = headers.get(normalise(key));
      if (position !== undefined) positions[key] = position;
      else if (column.required) missing.push(key);
    }
    if (missing.length > 0) {
      throw new InvalidSpreadsheetError(`The first row needs these columns: ${missing.join(', ')}`);
    }
    return positions;
  }
}

type Plain = string | number | boolean | Date | null;

// A cell's value without exceljs's wrappers: a formula's result, a hyperlink's
// text, rich text as plain text.
function plain(value: CellValue): Plain {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || value instanceof Date) return value;
  if ('richText' in value) return value.richText.map((part) => part.text).join('');
  if ('formula' in value || 'sharedFormula' in value) {
    return 'result' in value ? plain(value.result as CellValue) : null;
  }
  if ('text' in value) return plain(value.text as CellValue);
  if ('error' in value) return value.error;
  return null;
}

function isBlank(value: Plain): boolean {
  return value === null || (typeof value === 'string' && value.trim() === '');
}

function parseCell(
  value: Plain,
  column: Column,
  where: () => string,
): string | number | undefined {
  if (isBlank(value)) {
    if (column.required) throw new InvalidSpreadsheetError(`${where()} is empty`);
    return undefined;
  }
  if (column.type === 'text') return String(value).trim();

  const number = typeof value === 'number' ? value : Number(String(value).trim());
  if (typeof value === 'boolean' || value instanceof Date || !Number.isFinite(number)) {
    throw new InvalidSpreadsheetError(`${where()} should be a number, not "${String(value)}"`);
  }
  return number;
}

function normalise(header: string): string {
  return header.replace(/[\s_-]/g, '').toLowerCase();
}
