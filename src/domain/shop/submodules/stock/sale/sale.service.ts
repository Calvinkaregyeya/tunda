import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import { SaleModel, SaleType } from '../../../../../model';
import { StockItemNotFoundError } from '../stock.errors';
import { StockItemRepository } from '../stock.repo';
import { SaleStrategyFactory } from './factories/sale-strategy.factory';
import { SaleNotFoundError } from './sale.errors';
import { SaleRepository } from './sale.repo';
import { SaleItem } from './strategies/sale-creation.strategy';

export interface CreateSale {
  type: SaleType;
  items: SaleItem[];
}

// Sale depends on stock (it reduces stock through StockItemRepository).
// Stock never depends on sale.
@Injectable()
export class SaleService {
  constructor(
    private readonly saleStrategyFactory: SaleStrategyFactory,
    private readonly saleRepository: SaleRepository,
    private readonly stockItemRepository: StockItemRepository,
  ) {}

  // One transaction for the whole sale: the sale row, every stock reduction
  // and every line commit together or not at all.
  @Transactional()
  create(shopId: string, input: CreateSale): Promise<SaleModel> {
    return this.saleStrategyFactory
      .getStrategy(input.type)
      .create(shopId, input.items);
  }

  async get(id: string, shopId: string): Promise<SaleModel> {
    const sale = await this.saleRepository.findById(id, shopId);
    if (!sale) throw new SaleNotFoundError(id);
    return sale;
  }

  list(shopId: string): Promise<SaleModel[]> {
    return this.saleRepository.findAll(shopId);
  }

  async findByStockItem(stockItemId: string, shopId: string): Promise<SaleModel[]> {
    if (!(await this.stockItemRepository.findById(stockItemId, shopId))) {
      throw new StockItemNotFoundError(stockItemId);
    }
    return this.saleRepository.findByStockItem(stockItemId, shopId);
  }
}
