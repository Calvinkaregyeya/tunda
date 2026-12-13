import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { runOnTransactionCommit, Transactional } from 'typeorm-transactional';
import { SaleCompletedEvent } from '../../../../../../../events';
import { SaleModel, SaleType } from '../../../../../../../model';
import { StockItemNotFoundError } from '../../core/stock.errors';
import { StockItemRepository } from '../../core/stock.repo';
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
//
// Sale tells the rest of the shop about a completed sale with an event, so it
// never imports the modules that care (like ledger).
@Injectable()
export class SaleService {
  constructor(
    private readonly saleStrategyFactory: SaleStrategyFactory,
    private readonly saleRepository: SaleRepository,
    private readonly stockItemRepository: StockItemRepository,
    private readonly events: EventEmitter2,
  ) {}

  // One transaction for the whole sale: the sale row, every stock reduction
  // and every line commit together or not at all.
  @Transactional()
  async create(shopId: string, input: CreateSale): Promise<SaleModel> {
    const strategy = this.saleStrategyFactory.getStrategy(input.type);
    const sale = await strategy.create(shopId, input.items);

    if (strategy.completesSale) {
      // Only once the sale is committed: listeners never hear about a sale
      // that was rolled back, and the sale doesn't wait for them.
      runOnTransactionCommit(() =>
        this.events.emit(
          SaleCompletedEvent.eventName,
          new SaleCompletedEvent(
            shopId,
            sale.id,
            sale.type as SaleCompletedEvent['saleType'],
            sale.total,
            sale.amountPaid,
          ),
        ),
      );
    }
    return sale;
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
