import { DomainEvent } from './domain-event';

// Published by expenses once an expense has committed.
export class ExpenseRecordedEvent extends DomainEvent {
  constructor(
    readonly shopId: string,
    readonly expenseId: string,
    readonly description: string,
    readonly amount: number,
  ) {
    super();
  }
}
