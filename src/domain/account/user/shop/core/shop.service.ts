import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import { ShopModel } from '../../../../../model';
import { MemberCreationStrategy } from '../../core/strategies/member-creation.strategy';
import { NewUserInput } from '../../core/strategies/user-creation.strategy';
import { ShopNotFoundError } from './shop.errors';
import { ShopRepository } from './shop.repo';
import { UserShopRepository } from './user-shop.repo';

export interface ShopUser {
  userId: string;
  phone: string;
  name: string;
  // When they joined the shop.
  since: Date;
}

// The shop. It sits under the user, which sits under the account: a shop
// belongs to an account and its people are users, so shop depends on both,
// and neither knows about shops. Every module under the shop (stock, ledger,
// expenses) depends on it, and it depends on none of them.
//
// Who may open shops and add people (account owners) is checked before this,
// by AccountGuard. Here, every caller must already work in the shop they name.
@Injectable()
export class ShopService {
  constructor(
    private readonly shopRepository: ShopRepository,
    private readonly userShopRepository: UserShopRepository,
    private readonly memberCreation: MemberCreationStrategy,
  ) {}

  // The user who opens a shop works in it from the start. Both rows or neither.
  @Transactional()
  async open(name: string, accountId: string, userId: string): Promise<ShopModel> {
    const shop = await this.shopRepository.create(name, accountId);
    await this.userShopRepository.create(userId, shop.id);
    return shop;
  }

  async get(id: string, accountId: string, userId: string): Promise<ShopModel> {
    const shop = await this.shopRepository.findForUser(id, accountId, userId);
    if (!shop) throw new ShopNotFoundError(id);
    return shop;
  }

  list(accountId: string, userId: string): Promise<ShopModel[]> {
    return this.shopRepository.findAllForUser(accountId, userId);
  }

  async users(shopId: string, accountId: string, userId: string): Promise<ShopUser[]> {
    await this.get(shopId, accountId, userId);
    const users = await this.userShopRepository.findUsers(shopId);
    return users.map((link) => ({
      userId: link.userId,
      phone: link.user?.phone ?? '',
      name: link.user?.name ?? '',
      since: link.createdAt,
    }));
  }

  // Adding someone to a shop creates them: a new user, a member of the shop's
  // account, working in the shop. A phone number that's already taken is a
  // conflict (PhoneTakenError). All the rows or none.
  @Transactional()
  async addUser(
    shopId: string,
    accountId: string,
    byUserId: string,
    input: NewUserInput,
  ): Promise<ShopUser> {
    await this.get(shopId, accountId, byUserId);

    const { user } = await this.memberCreation.create(input, { accountId });
    const link = await this.userShopRepository.create(user.id, shopId);
    return { userId: user.id, phone: user.phone, name: user.name, since: link.createdAt };
  }
}
