import { ConflictError, InvalidError, NotFoundError } from '../../../../../domain.error';

export class StockItemNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Stock item ${id} was not found`);
  }
}

export class InsufficientStockError extends ConflictError {
  constructor(
    readonly stockItemId: string,
    readonly requested: number,
  ) {
    super(`Not enough stock for item ${stockItemId} (requested ${requested})`);
  }
}

export class DuplicateSkuError extends ConflictError {
  constructor(sku: string) {
    super(`A stock item with SKU ${sku} already exists in this shop`);
  }
}

export class MissingStockItemDetailsError extends InvalidError {
  constructor(sku: string) {
    super(`SKU ${sku} is new, so it needs a name and a selling price above 0`);
  }
}
