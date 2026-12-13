import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import { AccountRole } from '../../../../model';
import { AccountRepository } from '../../core/account.repo';
import { toUserAccount, UserAccount } from './public-user';
import { UserAccountRepository } from './user-account.repo';

export interface AccountMember {
  userId: string;
  phone: string;
  name: string;
  role: AccountRole;
  // When they joined the account.
  since: Date;
}

// The accounts a user is in. A user can be in many: they sign up into one, and
// can open more. Who is in an account is the user domain's business; the
// account itself knows nothing about users.
@Injectable()
export class UserService {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly userAccountRepository: UserAccountRepository,
  ) {}

  async list(userId: string): Promise<UserAccount[]> {
    const links = await this.userAccountRepository.findForUser(userId);
    return links.map(toUserAccount);
  }

  // A signed-in user opens another account, which they own. Both rows or neither.
  @Transactional()
  async open(userId: string, name: string): Promise<UserAccount> {
    const account = await this.accountRepository.create(name.trim());
    await this.userAccountRepository.create(userId, account.id, 'owner');
    return { id: account.id, name: account.name, role: 'owner' };
  }

  async members(accountId: string): Promise<AccountMember[]> {
    const links = await this.userAccountRepository.findMembers(accountId);
    return links.map((link) => ({
      userId: link.userId,
      phone: link.user?.phone ?? '',
      name: link.user?.name ?? '',
      role: link.role,
      since: link.createdAt,
    }));
  }
}
