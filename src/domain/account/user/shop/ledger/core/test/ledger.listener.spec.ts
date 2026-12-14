import { Test } from '@nestjs/testing';
import {
  EventBus,
  EventsModule,
  ExpenseRecordedEvent,
  SaleCompletedEvent,
} from '../../../../../../../events';
import { LedgerListener } from '../ledger.listener';
import { LedgerService } from '../ledger.service';

describe('LedgerListener', () => {
  function setup() {
    const ledgerService = { record: jest.fn().mockResolvedValue(undefined) };
    return {
      ledgerService,
      listener: new LedgerListener(ledgerService as unknown as LedgerService),
    };
  }

  it('records a completed sale as money in', async () => {
    const { listener, ledgerService } = setup();
    await listener.onSaleCompleted(new SaleCompletedEvent('shop-1', 'sale-1', 'paid', 4500, 4500));
    expect(ledgerService.record).toHaveBeenCalledWith({
      shopId: 'shop-1',
      source: 'sale',
      sourceId: 'sale-1',
      amount: 4500,
      description: 'Paid sale',
    });
  });

  it('notes how much of a credit sale is still unpaid', async () => {
    const { listener, ledgerService } = setup();
    await listener.onSaleCompleted(new SaleCompletedEvent('shop-1', 'sale-2', 'credit', 1000, 0));
    expect(ledgerService.record).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Credit sale (paid 0 of 1000)' }),
    );
  });

  it('records an expense as money out', async () => {
    const { listener, ledgerService } = setup();
    await listener.onExpenseRecorded(new ExpenseRecordedEvent('shop-1', 'exp-1', 'Rent', 150000));
    expect(ledgerService.record).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'expense', sourceId: 'exp-1', amount: -150000 }),
    );
  });

  // Through the bus rather than by calling the methods, so a missing or wrong
  // @Subscribe() fails here.
  it('hears completed sales and recorded expenses through the bus', async () => {
    const ledgerService = { record: jest.fn().mockResolvedValue(undefined) };
    const moduleRef = await Test.createTestingModule({
      imports: [EventsModule],
      providers: [LedgerListener, { provide: LedgerService, useValue: ledgerService }],
    }).compile();
    await moduleRef.init();
    const bus = moduleRef.get(EventBus);

    await bus.publish(new SaleCompletedEvent('shop-1', 'sale-1', 'paid', 4500, 4500));
    await bus.publish(new ExpenseRecordedEvent('shop-1', 'exp-1', 'Rent', 150000));

    expect(ledgerService.record.mock.calls.map(([entry]) => entry.sourceId)).toEqual([
      'sale-1',
      'exp-1',
    ]);
  });
});
