import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { UserShopModel } from '../../model';
import { AlreadyShopOwnerError } from './shop.errors';

// Who owns which shop. It lives in the shop domain because shop depends on
// users, not the other way round: the user domain never imports this.
@Injectable()
export class UserShopRepository {
  constructor(
    @InjectRepository(UserShopModel) private readonly model: Repository<UserShopModel>,
  ) {}

  async create(userId: string, shopId: string): Promise<UserShopModel> {
    try {
      return await this.model.save(this.model.create({ userId, shopId }));
    } catch (error) {
      // (userId, shopId) is unique: the same owner added twice at once.
      if (error instanceof QueryFailedError && (error as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new AlreadyShopOwnerError(userId, shopId);
      }
      throw error;
    }
  }

  isOwner(userId: string, shopId: string): Promise<boolean> {
    return this.model.existsBy({ userId, shopId });
  }

  // The owners of a shop with their user details, oldest owner first.
  findOwners(shopId: string): Promise<UserShopModel[]> {
    return this.model.find({
      where: { shopId },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
  }
}
