import { Injectable } from '@nestjs/common';
import { SaleModel, SaleStockItemModel, SaleType } from '../../../../../../../../model';
import { round2 } from '../../../../../../../money';
import { StockItemNotFoundError } from '../../../core/stock.errors';
import { StockItemRepository } from '../../../core/stock.repo';
import { SaleStockItemRepository } from '../sale-stock-item.repo';
import { SaleRepository } from '../sale.repo';

export interface SaleItem {
  stockItemId: string;
  quantity: number;
}

// How a sale is created. Paid, credit and quotation sales share every step and
// differ only in a few answers, which each concrete strategy gives:
//   - does this sale take stock off the shelf?
//   - how much has the customer paid?
//   - is it a completed sale the rest of the shop should hear about?
@Injectable()
export abstract class SaleCreationStrategy {
  abstract readonly type: SaleType;
  abstract readonly completesSale: boolean;
  protected abstract readonly reducesStock: boolean;
  protected abstract amountPaid(total: number): number;

  constructor(
    private readonly saleRepository: SaleRepository,
    private readonly stockItemRepository: StockItemRepository,
    private readonly saleStockItemRepository: SaleStockItemRepository,
  ) {}

  // Runs inside SaleService.create's transaction: if any step throws, nothing
  // here is saved and no stock is reduced.
  async create(shopId: string, items: SaleItem[]): Promise<SaleModel> {
    // 1. Create the sale.
    const sale = await this.saleRepository.create(shopId, this.type);

    // Take rows in a fixed order, so two sales of the same items always lock
    // them in the same order and can't deadlock each other.
    const ordered = [...items].sort((a, b) =>
      a.stockItemId.localeCompare(b.stockItemId),
    );

    const lines: SaleStockItemModel[] = [];
    for (const item of ordered) {
      const stockItem = await this.stockItemRepository.findById(item.stockItemId, shopId);
      if (!stockItem) throw new StockItemNotFoundError(item.stockItemId);

      // 2. Reduce the stock (throws InsufficientStockError if there isn't enough).
      if (this.reducesStock) {
        await this.stockItemRepository.reduce(stockItem.id, item.quantity, shopId);
      }

      // 3. Create the line, at today's selling price.
      lines.push(
        await this.saleStockItemRepository.create(
          sale,
          stockItem.id,
          item.quantity,
          stockItem.sellingPrice,
        ),
      );
    }

    // Rule: total = sum of the lines.
    sale.total = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    sale.amountPaid = this.amountPaid(sale.total);
    const saved = await this.saleRepository.save(sale);
    saved.lines = lines;
    return saved;
  }
}
