import { NotFoundError } from '../../domain.error';

export class AccountNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Account ${id} was not found`);
  }
}
