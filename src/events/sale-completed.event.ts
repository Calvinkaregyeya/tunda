import { DomainEvent } from './domain-event';

// Published by sale once a paid or credit sale has committed.
// Quotations never publish it.
export class SaleCompletedEvent extends DomainEvent {
  constructor(
    readonly shopId: string,
    readonly saleId: string,
    readonly saleType: 'paid' | 'credit',
    readonly total: number,
    readonly amountPaid: number,
  ) {
    super();
  }
}
