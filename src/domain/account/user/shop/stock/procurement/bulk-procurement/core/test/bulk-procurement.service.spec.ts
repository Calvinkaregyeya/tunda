jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { StockItemModel } from '../../../../../../../../../model';
import { StockItemRepository } from '../../../../core/stock.repo';
import { StockService } from '../../../../core/stock.service';
import { ProcurementService } from '../../../core/procurement.service';
import { BulkProcurementRowError } from '../bulk-procurement.errors';
import { BulkProcurementService } from '../bulk-procurement.service';

describe('BulkProcurementService (the coordinator)', () => {
  function setup(existingSkus: string[]) {
    const items = new Map<string, StockItemModel>(
      existingSkus.map((sku) => [sku, Object.assign(new StockItemModel(), { id: `id-${sku}`, sku })]),
    );
    const stockItemRepository = {
      findBySku: jest.fn(async (sku: string) => items.get(sku) ?? null),
    };
    const stockService = {
      create: jest.fn(async ({ sku }: { sku: string }) => {
        const item = Object.assign(new StockItemModel(), { id: `id-${sku}`, sku });
        items.set(sku, item);
        return item;
      }),
    };
    const procurementService = {
      receive: jest.fn(async (_shopId: string, input: { stockItemId: string }) => ({
        id: `proc-${input.stockItemId}`,
      })),
    };
    const service = new BulkProcurementService(
      stockService as unknown as StockService,
      stockItemRepository as unknown as StockItemRepository,
      procurementService as unknown as ProcurementService,
    );
    return { service, stockService, procurementService };
  }

  it('creates new SKUs through stock and records every row through procurement', async () => {
    const { service, stockService, procurementService } = setup(['SUGAR']);
    const result = await service.import(
      'shop-1',
      [
        { sku: 'SUGAR', quantity: 10, unitCost: 3800 },
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 5, unitCost: 24000 },
      ],
      'Wholesaler',
    );

    expect(stockService.create).toHaveBeenCalledTimes(1);
    expect(stockService.create).toHaveBeenCalledWith(
      expect.objectContaining({ shopId: 'shop-1', sku: 'RICE', name: 'Rice 5kg' }),
    );
    expect(procurementService.receive).toHaveBeenCalledTimes(2);
    expect(procurementService.receive).toHaveBeenCalledWith('shop-1', {
      stockItemId: 'id-SUGAR',
      quantity: 10,
      unitCost: 3800,
      supplier: 'Wholesaler',
    });
    expect(result.createdItems).toBe(1);
    expect(result.procurements).toHaveLength(2);
  });

  it('tops up a SKU that appears twice instead of creating it twice', async () => {
    const { service, stockService, procurementService } = setup([]);
    await service.import('shop-1', [
      { sku: 'OIL', name: 'Oil 1L', sellingPrice: 9000, quantity: 5, unitCost: 7000 },
      { sku: 'OIL', quantity: 5, unitCost: 6900 },
    ]);
    expect(stockService.create).toHaveBeenCalledTimes(1);
    expect(procurementService.receive).toHaveBeenCalledTimes(2);
  });

  it('rejects a new SKU without a name or selling price', async () => {
    const { service } = setup([]);
    await expect(
      service.import('shop-1', [{ sku: 'NEW', quantity: 1, unitCost: 100 }]),
    ).rejects.toBeInstanceOf(BulkProcurementRowError);
  });
});
