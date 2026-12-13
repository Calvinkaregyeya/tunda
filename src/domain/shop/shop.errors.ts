import { ConflictError, NotFoundError } from '../domain.error';

export class ShopNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Shop ${id} was not found`);
  }
}

// Owners are added by email, and only people with an account can be owners.
export class OwnerNotRegisteredError extends NotFoundError {
  constructor(email: string) {
    super(`No account uses ${email}: they need to register first`);
  }
}

export class AlreadyShopOwnerError extends ConflictError {
  constructor(userId: string, shopId: string) {
    super(`User ${userId} already owns shop ${shopId}`);
  }
}
