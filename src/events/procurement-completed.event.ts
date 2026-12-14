import { DomainEvent } from './domain-event';

// Published by procurement once received stock has committed: for a single
// delivery, or for every row of a bulk import once the whole import commits.
export class ProcurementCompletedEvent extends DomainEvent {
  constructor(
    readonly shopId: string,
    readonly procurementId: string,
    readonly stockItemId: string,
    readonly quantity: number,
    readonly totalCost: number,
  ) {
    super();
  }
}
