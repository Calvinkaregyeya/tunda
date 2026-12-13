import { Injectable } from '@nestjs/common';
import { AccountModel } from '../../../model';
import { AccountNotFoundError } from './account.errors';
import { AccountRepository } from './account.repo';

// The account is the root of the tree: users depend on it, shops depend on
// users. It depends on nothing of Tunda's, and knows nothing about users or
// shops (who is in an account is the user module's business).
@Injectable()
export class AccountService {
  constructor(private readonly accountRepository: AccountRepository) {}

  async get(id: string): Promise<AccountModel> {
    const account = await this.accountRepository.findById(id);
    if (!account) throw new AccountNotFoundError(id);
    return account;
  }
}
