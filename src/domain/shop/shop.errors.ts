import { NotFoundError } from '../domain.error';

export class ShopNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Shop ${id} was not found`);
  }
}
