import { Injectable } from '@nestjs/common';
import { AccountRepository } from '../../../core/account.repo';
import { UserAccountRepository } from '../user-account.repo';
import { UserRepository } from '../user.repo';
import { UserCreationStrategy } from './user-creation.strategy';

export interface SignUpContext {
  accountName: string;
}

// Signing up: the new user opens a new account and is its owner.
@Injectable()
export class OwnerCreationStrategy extends UserCreationStrategy<SignUpContext> {
  constructor(
    userRepository: UserRepository,
    userAccountRepository: UserAccountRepository,
    private readonly accountRepository: AccountRepository,
  ) {
    super(userRepository, userAccountRepository);
  }

  protected async joinAccount({ accountName }: SignUpContext) {
    const account = await this.accountRepository.create(accountName.trim());
    return { account, role: 'owner' as const };
  }
}
