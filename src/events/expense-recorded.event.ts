// Published by expenses once an expense has committed.
export class ExpenseRecordedEvent {
  static readonly eventName = 'expense.recorded';

  constructor(
    readonly shopId: string,
    readonly expenseId: string,
    readonly description: string,
    readonly amount: number,
    readonly occurredAt: Date = new Date(),
  ) {}
}
