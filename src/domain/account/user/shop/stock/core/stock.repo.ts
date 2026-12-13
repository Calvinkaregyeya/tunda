import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { StockItemModel } from '../../../../../../model';
import { InsufficientStockError, StockItemNotFoundError } from './stock.errors';

export interface NewStockItem {
  shopId: string;
  sku: string;
  name: string;
  sellingPrice: number;
}

// What other modules (sale, procurement) use to find and change stock.
// Every query is scoped to a shop, so one shop can never touch another's stock.
@Injectable()
export class StockItemRepository {
  constructor(
    @InjectRepository(StockItemModel)
    private readonly model: Repository<StockItemModel>,
  ) {}

  findById(id: string, shopId: string): Promise<StockItemModel | null> {
    return this.model.findOneBy({ id, shopId });
  }

  findBySku(sku: string, shopId: string): Promise<StockItemModel | null> {
    return this.model.findOneBy({ sku, shopId });
  }

  findAll(shopId: string): Promise<StockItemModel[]> {
    return this.model.find({ where: { shopId }, order: { name: 'ASC' } });
  }

  create(item: NewStockItem): Promise<StockItemModel> {
    return this.model.save(this.model.create({ ...item, quantity: 0 }));
  }

  async increase(id: string, qty: number, shopId: string): Promise<void> {
    const { affected } = await this.model.increment({ id, shopId }, 'quantity', qty);
    if (!affected) throw new StockItemNotFoundError(id);
  }

  // Rule: quantity never goes below 0. The check and the update are one
  // statement (UPDATE ... WHERE quantity >= qty), so two sales of the last
  // unit can't both succeed.
  async reduce(id: string, qty: number, shopId: string): Promise<void> {
    const { affected } = await this.model.decrement(
      { id, shopId, quantity: MoreThanOrEqual(qty) },
      'quantity',
      qty,
    );
    if (affected) return;
    if (!(await this.findById(id, shopId))) throw new StockItemNotFoundError(id);
    throw new InsufficientStockError(id, qty);
  }

  save(stockItem: StockItemModel): Promise<StockItemModel> {
    return this.model.save(stockItem);
  }
}
