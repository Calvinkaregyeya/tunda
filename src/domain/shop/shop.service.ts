import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import { normalizeEmail } from '../auth/email';
import { UserRepository } from '../auth/user.repo';
import { ShopModel } from '../../model';
import { AlreadyShopOwnerError, OwnerNotRegisteredError, ShopNotFoundError } from './shop.errors';
import { ShopRepository } from './shop.repo';
import { UserShopRepository } from './user-shop.repo';

export interface ShopOwner {
  userId: string;
  email: string;
  name: string;
  // When they became an owner.
  since: Date;
}

// The shop. Users come before shops: a shop's owners are users, so shop
// depends on the user domain (UserRepository), and users know nothing about
// shops. Every shop submodule depends on the shop, and it depends on none of them.
@Injectable()
export class ShopService {
  constructor(
    private readonly shopRepository: ShopRepository,
    private readonly userShopRepository: UserShopRepository,
    private readonly userRepository: UserRepository,
  ) {}

  // The user who opens a shop is its first owner. Both rows or neither.
  @Transactional()
  async open(name: string, userId: string): Promise<ShopModel> {
    const shop = await this.shopRepository.create(name);
    await this.userShopRepository.create(userId, shop.id);
    return shop;
  }

  async get(id: string, userId: string): Promise<ShopModel> {
    const shop = await this.shopRepository.findForOwner(id, userId);
    if (!shop) throw new ShopNotFoundError(id);
    return shop;
  }

  list(userId: string): Promise<ShopModel[]> {
    return this.shopRepository.findAllForOwner(userId);
  }

  async owners(shopId: string, userId: string): Promise<ShopOwner[]> {
    await this.get(shopId, userId);
    const owners = await this.userShopRepository.findOwners(shopId);
    return owners.map((owner) => ({
      userId: owner.userId,
      email: owner.user?.email ?? '',
      name: owner.user?.name ?? '',
      since: owner.createdAt,
    }));
  }

  // Any owner can add another owner, by the email they registered with.
  async addOwner(shopId: string, byUserId: string, email: string): Promise<ShopOwner> {
    await this.get(shopId, byUserId);

    const normalized = normalizeEmail(email);
    const user = await this.userRepository.findByEmail(normalized);
    if (!user) throw new OwnerNotRegisteredError(normalized);
    if (await this.userShopRepository.isOwner(user.id, shopId)) {
      throw new AlreadyShopOwnerError(user.id, shopId);
    }

    const owner = await this.userShopRepository.create(user.id, shopId);
    return { userId: user.id, email: user.email, name: user.name, since: owner.createdAt };
  }
}
