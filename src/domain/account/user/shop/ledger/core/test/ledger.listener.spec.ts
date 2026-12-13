import { ExpenseRecordedEvent, SaleCompletedEvent } from '../../../../../../../events';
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

  it('logs instead of throwing when the ledger write fails: the sale still stands', async () => {
    const { listener, ledgerService } = setup();
    ledgerService.record.mockRejectedValueOnce(new Error('database is down'));
    const log = jest.spyOn((listener as any).logger, 'error').mockImplementation(() => undefined);
    await expect(
      listener.onSaleCompleted(new SaleCompletedEvent('shop-1', 'sale-3', 'paid', 10, 10)),
    ).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });
});
