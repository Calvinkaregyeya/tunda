jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import {
  InvalidSpreadsheetError,
  SpreadsheetReader,
} from '../../../../../../../../../integrations/spreadsheet';
import { StockItemModel } from '../../../../../../../../../model';
import { MissingStockItemDetailsError } from '../../../../core/stock.errors';
import { StockItemDetails, StockService } from '../../../../core/stock.service';
import { ProcurementService } from '../../../core/procurement.service';
import { BulkProcurementService, DELIVERY_COLUMNS } from '../bulk-procurement.service';

interface Row {
  sku: string;
  name?: string;
  sellingPrice?: number;
  quantity: number;
  unitCost: number;
}

describe('BulkProcurementService (the coordinator)', () => {
  const file = { originalname: 'delivery.xlsx', buffer: Buffer.from('a spreadsheet') };

  // Each collaborator is a fake service: the coordinator only talks to services.
  function setup(rows: Row[], existingSkus: string[] = []) {
    const spreadsheetReader = { read: jest.fn().mockResolvedValue(rows) };

    const items = new Map<string, StockItemModel>(
      existingSkus.map((sku) => [sku, Object.assign(new StockItemModel(), { id: `id-${sku}`, sku })]),
    );
    const stockService = {
      findOrCreate: jest.fn(async ({ sku }: StockItemDetails) => {
        const existing = items.get(sku);
        if (existing) return { item: existing, created: false };
        const item = Object.assign(new StockItemModel(), { id: `id-${sku}`, sku });
        items.set(sku, item);
        return { item, created: true };
      }),
    };
    const procurementService = {
      receive: jest.fn(async (_shopId: string, input: { stockItemId: string }) => ({
        id: `proc-${input.stockItemId}`,
      })),
    };

    const service = new BulkProcurementService(
      spreadsheetReader as unknown as SpreadsheetReader,
      stockService as unknown as StockService,
      procurementService as unknown as ProcurementService,
    );
    return { service, spreadsheetReader, stockService, procurementService };
  }

  it('reads the delivery, finds or creates each SKU through stock, and receives every row through procurement', async () => {
    const { service, spreadsheetReader, stockService, procurementService } = setup(
      [
        { sku: 'SUGAR', quantity: 10, unitCost: 3800 },
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 5, unitCost: 24000 },
      ],
      ['SUGAR'],
    );

    const result = await service.import('shop-1', file, 'Wholesaler');

    expect(spreadsheetReader.read).toHaveBeenCalledWith(file, DELIVERY_COLUMNS);
    expect(stockService.findOrCreate).toHaveBeenCalledWith({
      shopId: 'shop-1',
      sku: 'RICE',
      name: 'Rice 5kg',
      sellingPrice: 28000,
    });
    expect(procurementService.receive.mock.calls).toEqual([
      ['shop-1', { stockItemId: 'id-SUGAR', quantity: 10, unitCost: 3800, supplier: 'Wholesaler' }],
      ['shop-1', { stockItemId: 'id-RICE', quantity: 5, unitCost: 24000, supplier: 'Wholesaler' }],
    ]);
    expect(result.createdItems).toBe(1);
    expect(result.procurements).toHaveLength(2);
  });

  it('counts an SKU that appears twice as created once', async () => {
    const { service, procurementService } = setup([
      { sku: 'OIL', name: 'Oil 1L', sellingPrice: 9000, quantity: 5, unitCost: 7000 },
      { sku: 'OIL', quantity: 5, unitCost: 6900 },
    ]);

    const result = await service.import('shop-1', file);

    expect(result.createdItems).toBe(1);
    expect(procurementService.receive).toHaveBeenCalledTimes(2);
  });

  it('stops at the first row a service refuses, and lets its error through', async () => {
    const { service, stockService, procurementService } = setup([
      { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 5, unitCost: 24000 },
      { sku: 'NEW', quantity: 1, unitCost: 100 },
      { sku: 'SUGAR', name: 'Sugar 1kg', sellingPrice: 4500, quantity: 2, unitCost: 3800 },
    ]);
    stockService.findOrCreate.mockImplementationOnce(async () => ({
      item: Object.assign(new StockItemModel(), { id: 'id-RICE' }),
      created: true,
    }));
    stockService.findOrCreate.mockRejectedValueOnce(new MissingStockItemDetailsError('NEW'));

    await expect(service.import('shop-1', file)).rejects.toBeInstanceOf(
      MissingStockItemDetailsError,
    );
    expect(stockService.findOrCreate).toHaveBeenCalledTimes(2);
    expect(procurementService.receive).toHaveBeenCalledTimes(1);
  });

  it('touches neither stock nor procurement when the file cannot be read', async () => {
    const { service, spreadsheetReader, stockService, procurementService } = setup([]);
    spreadsheetReader.read.mockRejectedValueOnce(new InvalidSpreadsheetError('no unitCost column'));

    await expect(service.import('shop-1', file)).rejects.toBeInstanceOf(InvalidSpreadsheetError);
    expect(stockService.findOrCreate).not.toHaveBeenCalled();
    expect(procurementService.receive).not.toHaveBeenCalled();
  });
});
