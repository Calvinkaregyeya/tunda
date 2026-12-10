// Events say something has already happened. They live here, outside domain/,
// so the module that publishes an event and the modules that listen to it share
// only this file, never each other.

// Published by sale once a paid or credit sale has committed.
// Quotations never publish it.
export class SaleCompletedEvent {
  static readonly eventName = 'sale.completed';

  constructor(
    readonly shopId: string,
    readonly saleId: string,
    readonly saleType: 'paid' | 'credit',
    readonly total: number,
    readonly amountPaid: number,
    readonly occurredAt: Date = new Date(),
  ) {}
}
