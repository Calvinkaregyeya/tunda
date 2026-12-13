import { ConflictError, NotFoundError } from '../../../../domain.error';

export class ShopNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Shop ${id} was not found`);
  }
}

export class AlreadyInShopError extends ConflictError {
  constructor(userId: string, shopId: string) {
    super(`User ${userId} is already in shop ${shopId}`);
  }
}
