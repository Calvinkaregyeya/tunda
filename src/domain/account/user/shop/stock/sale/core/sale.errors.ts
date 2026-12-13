import { InvalidError, NotFoundError } from '../../../../../../domain.error';

export class SaleNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Sale ${id} was not found`);
  }
}

export class UnknownSaleTypeError extends InvalidError {
  constructor(type: string) {
    super(`Unknown sale type: ${type}`);
  }
}
