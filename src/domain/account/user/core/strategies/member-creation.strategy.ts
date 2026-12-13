import { Injectable } from '@nestjs/common';
import { AccountNotFoundError } from '../../../core/account.errors';
import { AccountRepository } from '../../../core/account.repo';
import { UserAccountRepository } from '../user-account.repo';
import { UserRepository } from '../user.repo';
import { UserCreationStrategy } from './user-creation.strategy';

export interface AddedToAccountContext {
  accountId: string;
}

// Being added by an account's owner: the new user joins that account as a
// member. The shop domain uses this when an owner adds someone to a shop, then
// puts them in the shop itself (users know nothing about shops).
@Injectable()
export class MemberCreationStrategy extends UserCreationStrategy<AddedToAccountContext> {
  constructor(
    userRepository: UserRepository,
    userAccountRepository: UserAccountRepository,
    private readonly accountRepository: AccountRepository,
  ) {
    super(userRepository, userAccountRepository);
  }

  protected async joinAccount({ accountId }: AddedToAccountContext) {
    const account = await this.accountRepository.findById(accountId);
    if (!account) throw new AccountNotFoundError(accountId);
    return { account, role: 'member' as const };
  }
}
