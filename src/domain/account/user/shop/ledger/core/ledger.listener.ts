import { Injectable } from '@nestjs/common';
import { ExpenseRecordedEvent, SaleCompletedEvent, Subscribe } from '../../../../../../events';
import { LedgerService } from './ledger.service';

// The ledger subscribes to things that have already happened elsewhere in the
// shop: completed sales and recorded expenses. It imports the event classes,
// never the modules that publish them: sale doesn't know the ledger exists.
//
// Both run after the publisher's transaction has committed. If one fails, the
// sale or expense still stands: the bus logs the failure instead of throwing it
// back (a real system would retry, for example from an outbox table).
@Injectable()
export class LedgerListener {
  constructor(private readonly ledgerService: LedgerService) {}

  @Subscribe(SaleCompletedEvent)
  async onSaleCompleted(event: SaleCompletedEvent): Promise<void> {
    await this.ledgerService.record({
      shopId: event.shopId,
      source: 'sale',
      sourceId: event.saleId,
      amount: event.total,
      description:
        event.saleType === 'credit'
          ? `Credit sale (paid ${event.amountPaid} of ${event.total})`
          : 'Paid sale',
    });
  }

  @Subscribe(ExpenseRecordedEvent)
  async onExpenseRecorded(event: ExpenseRecordedEvent): Promise<void> {
    await this.ledgerService.record({
      shopId: event.shopId,
      source: 'expense',
      sourceId: event.expenseId,
      amount: -event.amount,
      description: `Expense: ${event.description}`,
    });
  }
}
