import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isDuplicateEntry } from '../../../../../database/mysql-errors';
import { UserShopModel } from '../../../../../model';
import { AlreadyInShopError } from './shop.errors';

// Who works in which shop. It lives in the shop module because shops depend on
// users, not the other way round: the user module never imports this.
@Injectable()
export class UserShopRepository {
  constructor(
    @InjectRepository(UserShopModel) private readonly model: Repository<UserShopModel>,
  ) {}

  async create(userId: string, shopId: string): Promise<UserShopModel> {
    try {
      return await this.model.save(this.model.create({ userId, shopId }));
    } catch (error) {
      // (userId, shopId) is unique: a user is in a shop once.
      if (isDuplicateEntry(error)) throw new AlreadyInShopError(userId, shopId);
      throw error;
    }
  }

  // The users of a shop with their details, longest-serving first.
  findUsers(shopId: string): Promise<UserShopModel[]> {
    return this.model.find({
      where: { shopId },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
  }
}
