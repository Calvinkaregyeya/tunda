// Run commit hooks straight away and make @Transactional() a no-op: this spec
// is about what SaleService decides, not about the database.
jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
  runOnTransactionCommit: (callback: () => void) => callback(),
}));

import { EventEmitter2 } from '@nestjs/event-emitter';
import { SaleCompletedEvent } from '../../../../../../../../events';
import { SaleModel } from '../../../../../../../../model';
import { StockItemNotFoundError } from '../../../core/stock.errors';
import { StockItemRepository } from '../../../core/stock.repo';
import { SaleStrategyFactory } from '../factories/sale-strategy.factory';
import { SaleRepository } from '../sale.repo';
import { SaleService } from '../sale.service';
import { SaleCreationStrategy } from '../strategies/sale-creation.strategy';

describe('SaleService', () => {
  const sale = Object.assign(new SaleModel(), {
    id: 'sale-1',
    type: 'paid',
    total: 3000,
    amountPaid: 3000,
  });

  function setup(completesSale: boolean) {
    const strategy = {
      completesSale,
      create: jest.fn().mockResolvedValue(sale),
    } as unknown as SaleCreationStrategy;
    const factory = { getStrategy: jest.fn().mockReturnValue(strategy) };
    const saleRepository = { findByStockItem: jest.fn().mockResolvedValue([sale]) };
    const stockItemRepository = { findById: jest.fn().mockResolvedValue({ id: 'item-a' }) };
    const events = { emit: jest.fn() };
    const service = new SaleService(
      factory as unknown as SaleStrategyFactory,
      saleRepository as unknown as SaleRepository,
      stockItemRepository as unknown as StockItemRepository,
      events as unknown as EventEmitter2,
    );
    return { service, factory, strategy, events, stockItemRepository };
  }

  const items = [{ stockItemId: 'item-a', quantity: 3 }];

  it('creates the sale with the strategy the factory picks', async () => {
    const { service, factory, strategy } = setup(true);
    await expect(service.create('shop-1', { type: 'paid', items })).resolves.toBe(sale);
    expect(factory.getStrategy).toHaveBeenCalledWith('paid');
    expect(strategy.create).toHaveBeenCalledWith('shop-1', items);
  });

  it('publishes SaleCompleted once a completing sale commits', async () => {
    const { service, events } = setup(true);
    await service.create('shop-1', { type: 'paid', items });
    expect(events.emit).toHaveBeenCalledWith(
      SaleCompletedEvent.eventName,
      expect.objectContaining({ shopId: 'shop-1', saleId: 'sale-1', total: 3000 }),
    );
  });

  it('publishes nothing for a sale that does not complete (a quotation)', async () => {
    const { service, events } = setup(false);
    await service.create('shop-1', { type: 'quotation', items });
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('finds sales for a stock item only if the item is in the shop', async () => {
    const { service, stockItemRepository } = setup(true);
    await expect(service.findByStockItem('item-a', 'shop-1')).resolves.toEqual([sale]);

    stockItemRepository.findById.mockResolvedValueOnce(null);
    await expect(service.findByStockItem('item-x', 'shop-1')).rejects.toBeInstanceOf(
      StockItemNotFoundError,
    );
  });
});
