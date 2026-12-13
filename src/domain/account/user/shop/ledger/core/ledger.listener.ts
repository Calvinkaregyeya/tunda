import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ExpenseRecordedEvent, SaleCompletedEvent } from '../../../../../../events';
import { LedgerService } from './ledger.service';

// The ledger listens for things that have already happened elsewhere in the
// shop: completed sales and recorded expenses. It imports the event classes, never the modules that publish them:
// sale doesn't know the ledger exists.
@Injectable()
export class LedgerListener {
  private readonly logger = new Logger(LedgerListener.name);

  constructor(private readonly ledgerService: LedgerService) {}

  // Runs after the sale has committed. If this fails, the sale still stands,
  // so the failure is logged rather than thrown (a real system would retry,
  // for example from an outbox table).
  @OnEvent(SaleCompletedEvent.eventName, { async: true, promisify: true })
  async onSaleCompleted(event: SaleCompletedEvent): Promise<void> {
    try {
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
    } catch (error) {
      this.logger.error(`Could not record sale ${event.saleId} in the ledger`, error);
    }
  }

  @OnEvent(ExpenseRecordedEvent.eventName, { async: true, promisify: true })
  async onExpenseRecorded(event: ExpenseRecordedEvent): Promise<void> {
    try {
      await this.ledgerService.record({
        shopId: event.shopId,
        source: 'expense',
        sourceId: event.expenseId,
        amount: -event.amount,
        description: `Expense: ${event.description}`,
      });
    } catch (error) {
      this.logger.error(`Could not record expense ${event.expenseId} in the ledger`, error);
    }
  }
}
