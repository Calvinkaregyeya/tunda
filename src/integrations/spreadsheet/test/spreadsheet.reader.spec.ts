import { CellValue, Workbook } from 'exceljs';
import { InvalidSpreadsheetError } from '../spreadsheet.errors';
import { MAX_ROWS, SpreadsheetReader } from '../spreadsheet.reader';

const COLUMNS = {
  sku: { type: 'text', required: true },
  name: { type: 'text' },
  sellingPrice: { type: 'number' },
  quantity: { type: 'number', required: true },
} as const;

// A real .xlsx file, built in memory.
async function xlsx(rows: CellValue[][], originalname = 'delivery.xlsx', extraSheet?: CellValue[][]) {
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet('Delivery');
  rows.forEach((row) => sheet.addRow(row));
  if (extraSheet) workbook.addWorksheet('Other').addRows(extraSheet);
  return { originalname, buffer: Buffer.from(await workbook.xlsx.writeBuffer()) };
}

const csv = (text: string, originalname = 'delivery.csv') => ({
  originalname,
  buffer: Buffer.from(text),
});

describe('SpreadsheetReader', () => {
  const reader = new SpreadsheetReader();

  describe('reading', () => {
    it('reads a .xlsx file into typed rows, matching headers whatever their case or spacing', async () => {
      const file = await xlsx([
        ['SKU', 'Name', 'Selling price', 'QUANTITY', 'notes'],
        ['RICE-5KG', 'Rice 5kg', 28000, 20, 'ignored'],
        ['SUGAR-1KG', null, null, 2],
      ]);

      await expect(reader.read(file, COLUMNS)).resolves.toEqual([
        { sku: 'RICE-5KG', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20 },
        { sku: 'SUGAR-1KG', quantity: 2 },
      ]);
    });

    it('reads a .csv file, keeping text as it is written and reading numbers from text', async () => {
      const file = csv('sku,name,selling_price,quantity\n001, Rice 5kg ,28000.5, 3\n');

      await expect(reader.read(file, COLUMNS)).resolves.toEqual([
        { sku: '001', name: 'Rice 5kg', sellingPrice: 28000.5, quantity: 3 },
      ]);
    });

    it('reads a formula as its result, and rich text and links as their text', async () => {
      const file = await xlsx([
        ['sku', 'name', 'quantity'],
        [{ richText: [{ text: 'RI' }, { text: 'CE' }] }, { text: 'Rice', hyperlink: 'https://example.com' }, { formula: '2*10', result: 20 }],
      ]);

      await expect(reader.read(file, COLUMNS)).resolves.toEqual([
        { sku: 'RICE', name: 'Rice', quantity: 20 },
      ]);
    });

    it('skips empty rows and does without optional columns the file does not have', async () => {
      const file = csv('quantity,sku\n4,RICE\n,\n\n1,OIL\n');

      await expect(reader.read(file, COLUMNS)).resolves.toEqual([
        { sku: 'RICE', quantity: 4 },
        { sku: 'OIL', quantity: 1 },
      ]);
    });

    it('reads only the first sheet', async () => {
      const file = await xlsx([['sku', 'quantity'], ['RICE', 1]], 'delivery.XLSX', [
        ['sku', 'quantity'],
        ['OTHER', 9],
      ]);

      await expect(reader.read(file, COLUMNS)).resolves.toEqual([{ sku: 'RICE', quantity: 1 }]);
    });
  });

  describe('refusing', () => {
    async function refusal(file: { originalname: string; buffer: Buffer }) {
      const error = await reader.read(file, COLUMNS).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(InvalidSpreadsheetError);
      return (error as Error).message;
    }

    it('refuses a file that is not .xlsx or .csv', async () => {
      await expect(refusal(csv('sku,quantity\nRICE,1\n', 'delivery.pdf'))).resolves.toBe(
        "delivery.pdf isn't a spreadsheet: upload a .xlsx or .csv file",
      );
    });

    it('refuses a .xlsx file that is not really one', async () => {
      await expect(refusal(csv('sku,quantity\nRICE,1\n', 'delivery.xlsx'))).resolves.toBe(
        'delivery.xlsx could not be read as a .xlsx file',
      );
    });

    it('names every required column the first row lacks', async () => {
      await expect(refusal(csv('name,price\nRice,1\n'))).resolves.toBe(
        'The first row needs these columns: sku, quantity',
      );
    });

    it('refuses a file with headers but no rows', async () => {
      await expect(refusal(csv('sku,quantity\n'))).resolves.toBe('delivery.csv has no rows');
    });

    it(`refuses more than ${MAX_ROWS} rows`, async () => {
      const rows = Array.from({ length: MAX_ROWS + 1 }, (_, i) => `SKU-${i},1`).join('\n');
      await expect(refusal(csv(`sku,quantity\n${rows}\n`))).resolves.toBe(
        `delivery.csv has ${MAX_ROWS + 1} rows; it can have at most ${MAX_ROWS}`,
      );
    });

    it('says which row is missing a required cell', async () => {
      await expect(refusal(csv('sku,quantity\nRICE,1\n,2\n'))).resolves.toBe('Row 3, sku is empty');
    });

    it('says which row holds something that is not a number', async () => {
      await expect(refusal(csv('sku,quantity\nRICE,ten\n'))).resolves.toBe(
        'Row 2, quantity should be a number, not "ten"',
      );
    });
  });
});
