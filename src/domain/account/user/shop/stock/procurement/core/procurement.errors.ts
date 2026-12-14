import { InvalidError } from '../../../../../../domain.error';

// A procurement brings stock in, so it can't take it out: the quantity must be
// above 0, and the cost can't be negative.
export class InvalidProcurementError extends InvalidError {}
