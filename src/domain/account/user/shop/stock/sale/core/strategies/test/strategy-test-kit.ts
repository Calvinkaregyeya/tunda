import { SaleModel, SaleStockItemModel, StockItemModel } from '../../../../../../../../../model';
import { StockItemRepository } from '../../../../core/stock.repo';
import { SaleStockItemRepository } from '../../sale-stock-item.repo';
import { SaleRepository } from '../../sale.repo';

// Hand-made fakes for the three repositories a sale strategy uses.
export function strategyTestKit(stock: Record<string, Partial<StockItemModel>>) {
  const saleRepository = {
    create: jest.fn(async (shopId: string, type: SaleModel['type']) =>
      Object.assign(new SaleModel(), { id: 'sale-1', shopId, type, total: 0, amountPaid: 0 }),
    ),
    save: jest.fn(async (sale: SaleModel) => sale),
  };
  const stockItemRepository = {
    findById: jest.fn(async (id: string) =>
      stock[id] ? Object.assign(new StockItemModel(), { id, ...stock[id] }) : null,
    ),
    reduce: jest.fn(async (_id: string, _quantity: number, _shopId: string) => undefined),
  };
  const saleStockItemRepository = {
    create: jest.fn(
      async (sale: SaleModel, stockItemId: string, quantity: number, price: number) =>
        Object.assign(new SaleStockItemModel(), {
          saleId: sale.id,
          stockItemId,
          quantity,
          price,
          lineTotal: quantity * price,
        }),
    ),
  };
  return {
    saleRepository,
    stockItemRepository,
    saleStockItemRepository,
    deps: [
      saleRepository as unknown as SaleRepository,
      stockItemRepository as unknown as StockItemRepository,
      saleStockItemRepository as unknown as SaleStockItemRepository,
    ] as const,
  };
}
