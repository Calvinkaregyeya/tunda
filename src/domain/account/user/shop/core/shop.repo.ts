import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShopModel } from '../../../../../model';

// Finds and saves a shop. Reads go through the account and the shop's users:
// a shop the caller doesn't work in, or one in another account, is the same as
// a shop that doesn't exist.
@Injectable()
export class ShopRepository {
  constructor(
    @InjectRepository(ShopModel) private readonly model: Repository<ShopModel>,
  ) {}

  create(name: string, accountId: string): Promise<ShopModel> {
    return this.model.save(this.model.create({ name, accountId }));
  }

  findForUser(id: string, accountId: string, userId: string): Promise<ShopModel | null> {
    return this.forUser(accountId, userId).andWhere('shop.id = :id', { id }).getOne();
  }

  existsForUser(id: string, accountId: string, userId: string): Promise<boolean> {
    return this.forUser(accountId, userId).andWhere('shop.id = :id', { id }).getExists();
  }

  findAllForUser(accountId: string, userId: string): Promise<ShopModel[]> {
    return this.forUser(accountId, userId).orderBy('shop.createdAt', 'ASC').getMany();
  }

  private forUser(accountId: string, userId: string) {
    return this.model
      .createQueryBuilder('shop')
      .innerJoin('shop.users', 'member', 'member.userId = :userId', { userId })
      .where('shop.accountId = :accountId', { accountId });
  }
}
