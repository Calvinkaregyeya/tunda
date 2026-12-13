import { Injectable } from '@nestjs/common';
import { StockItemModel } from '../../../../../../model';
import { DuplicateSkuError, StockItemNotFoundError } from './stock.errors';
import { NewStockItem, StockItemRepository } from './stock.repo';

// Stock's own operations. Other modules use StockItemRepository directly when
// all they need is to find or change stock.
@Injectable()
export class StockService {
  constructor(private readonly stockItemRepository: StockItemRepository) {}

  // A new item starts with no stock: stock only comes in through a procurement.
  async create(item: NewStockItem): Promise<StockItemModel> {
    if (await this.stockItemRepository.findBySku(item.sku, item.shopId)) {
      throw new DuplicateSkuError(item.sku);
    }
    return this.stockItemRepository.create(item);
  }

  list(shopId: string): Promise<StockItemModel[]> {
    return this.stockItemRepository.findAll(shopId);
  }

  async get(id: string, shopId: string): Promise<StockItemModel> {
    const item = await this.stockItemRepository.findById(id, shopId);
    if (!item) throw new StockItemNotFoundError(id);
    return item;
  }
}
