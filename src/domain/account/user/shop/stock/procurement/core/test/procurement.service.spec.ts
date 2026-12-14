jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { EventBus, ProcurementCompletedEvent } from '../../../../../../../../events';
import { StockItemNotFoundError } from '../../../core/stock.errors';
import { StockItemRepository } from '../../../core/stock.repo';
import { InvalidProcurementError } from '../procurement.errors';
import { ProcurementRepository } from '../procurement.repo';
import { ProcurementService } from '../procurement.service';

describe('ProcurementService', () => {
  describe('receive', () => {
    function setup() {
      const procurementRepository = { create: jest.fn(async (p: object) => ({ id: 'proc-1', ...p })) };
      const stockItemRepository = {
        findById: jest.fn().mockResolvedValue({ id: 'item-1' }),
        increase: jest.fn().mockResolvedValue(undefined),
      };
      const events = { publishAfterCommit: jest.fn() };
      const service = new ProcurementService(
        procurementRepository as unknown as ProcurementRepository,
        stockItemRepository as unknown as StockItemRepository,
        events as unknown as EventBus,
      );
      return { service, procurementRepository, stockItemRepository, events };
    }

    it('records the procurement and adds its quantity to the stock item', async () => {
      const { service, stockItemRepository } = setup();

      const procurement = await service.receive('shop-1', {
        stockItemId: 'item-1',
        quantity: 4,
        unitCost: 2500.5,
      });

      expect(procurement).toMatchObject({ quantity: 4, totalCost: 10002, supplier: null });
      expect(stockItemRepository.increase).toHaveBeenCalledWith('item-1', 4, 'shop-1');
    });

    it('publishes ProcurementCompleted once the procurement commits', async () => {
      const { service, events } = setup();

      await service.receive('shop-1', { stockItemId: 'item-1', quantity: 4, unitCost: 2500.5 });

      expect(events.publishAfterCommit).toHaveBeenCalledTimes(1);
      const [event] = events.publishAfterCommit.mock.calls[0];
      expect(event).toBeInstanceOf(ProcurementCompletedEvent);
      expect(event).toMatchObject({
        shopId: 'shop-1',
        procurementId: 'proc-1',
        stockItemId: 'item-1',
        quantity: 4,
        totalCost: 10002,
      });
    });

    it('accepts stock that cost nothing', async () => {
      const { service } = setup();
      await expect(
        service.receive('shop-1', { stockItemId: 'item-1', quantity: 1, unitCost: 0 }),
      ).resolves.toMatchObject({ totalCost: 0 });
    });

    it.each([
      ['a quantity of 0', { quantity: 0, unitCost: 100 }],
      ['a negative quantity, which would take stock out', { quantity: -5, unitCost: 100 }],
      ['a quantity that is not a number', { quantity: Number.NaN, unitCost: 100 }],
      ['a negative unit cost', { quantity: 1, unitCost: -1 }],
    ])('refuses %s, before touching stock', async (_case, amounts) => {
      const { service, procurementRepository, stockItemRepository } = setup();

      await expect(
        service.receive('shop-1', { stockItemId: 'item-1', ...amounts }),
      ).rejects.toBeInstanceOf(InvalidProcurementError);
      expect(procurementRepository.create).not.toHaveBeenCalled();
      expect(stockItemRepository.increase).not.toHaveBeenCalled();
    });

    it('publishes nothing for stock it could not receive', async () => {
      const { service, stockItemRepository, events } = setup();
      stockItemRepository.findById.mockResolvedValueOnce(null);

      await expect(
        service.receive('shop-1', { stockItemId: 'item-x', quantity: 1, unitCost: 100 }),
      ).rejects.toBeInstanceOf(StockItemNotFoundError);
      await expect(
        service.receive('shop-1', { stockItemId: 'item-1', quantity: 0, unitCost: 100 }),
      ).rejects.toBeInstanceOf(InvalidProcurementError);
      expect(events.publishAfterCommit).not.toHaveBeenCalled();
    });
  });
});
