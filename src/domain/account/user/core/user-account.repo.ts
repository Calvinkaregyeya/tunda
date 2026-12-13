import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isDuplicateEntry } from '../../../../database/mysql-errors';
import { AccountRole, UserAccountModel } from '../../../../model';
import { AlreadyInAccountError } from './user.errors';

// Who is in which account, and as what. It lives in the user domain because
// users depend on accounts: the account domain never imports this.
@Injectable()
export class UserAccountRepository {
  constructor(
    @InjectRepository(UserAccountModel) private readonly model: Repository<UserAccountModel>,
  ) {}

  async create(userId: string, accountId: string, role: AccountRole): Promise<UserAccountModel> {
    try {
      return await this.model.save(this.model.create({ userId, accountId, role }));
    } catch (error) {
      // (userId, accountId) is unique: a user is in an account once.
      if (isDuplicateEntry(error)) throw new AlreadyInAccountError(userId, accountId);
      throw error;
    }
  }

  // One user's place in one account, with the account; null if they're not in it.
  find(userId: string, accountId: string): Promise<UserAccountModel | null> {
    return this.model.findOne({ where: { userId, accountId }, relations: { account: true } });
  }

  // Every account the user is in, oldest first.
  findForUser(userId: string): Promise<UserAccountModel[]> {
    return this.model.find({
      where: { userId },
      relations: { account: true },
      order: { createdAt: 'ASC' },
    });
  }

  // Everyone in an account, with their user details, oldest first.
  findMembers(accountId: string): Promise<UserAccountModel[]> {
    return this.model.find({
      where: { accountId },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
  }
}
