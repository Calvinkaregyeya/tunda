import { Injectable } from '@nestjs/common';
import { StockItemModel } from '../../../../../../model';
import {
  DuplicateSkuError,
  MissingStockItemDetailsError,
  StockItemNotFoundError,
} from './stock.errors';
import { NewStockItem, StockItemRepository } from './stock.repo';

// An item to find by its SKU, with what's needed to create it if it's new.
export interface StockItemDetails {
  shopId: string;
  sku: string;
  name?: string;
  sellingPrice?: number;
}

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

  // For callers that need an item to exist, like the bulk import: an SKU already
  // in the shop comes back as it is, and a new one is created, which needs a
  // name and a selling price. The rule lives here, in stock, not in its callers.
  async findOrCreate(
    details: StockItemDetails,
  ): Promise<{ item: StockItemModel; created: boolean }> {
    const existing = await this.stockItemRepository.findBySku(details.sku, details.shopId);
    if (existing) return { item: existing, created: false };

    const { shopId, sku, name, sellingPrice } = details;
    if (!name || sellingPrice === undefined || !(sellingPrice > 0)) {
      throw new MissingStockItemDetailsError(sku);
    }
    const item = await this.stockItemRepository.create({ shopId, sku, name, sellingPrice });
    return { item, created: true };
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
