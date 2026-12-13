import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShopModel } from '../../model';

// Finds and saves a shop. Reads go through the shop's owners: a shop the caller
// doesn't own is the same as a shop that doesn't exist.
@Injectable()
export class ShopRepository {
  constructor(
    @InjectRepository(ShopModel) private readonly model: Repository<ShopModel>,
  ) {}

  create(name: string): Promise<ShopModel> {
    return this.model.save(this.model.create({ name }));
  }

  findForOwner(id: string, userId: string): Promise<ShopModel | null> {
    return this.ownedBy(userId).andWhere('shop.id = :id', { id }).getOne();
  }

  findAllForOwner(userId: string): Promise<ShopModel[]> {
    return this.ownedBy(userId).orderBy('shop.createdAt', 'ASC').getMany();
  }

  private ownedBy(userId: string) {
    return this.model
      .createQueryBuilder('shop')
      .innerJoin('shop.owners', 'owner', 'owner.userId = :userId', { userId });
  }
}
