import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShopModel } from '../../model';

// Finds and saves a shop.
@Injectable()
export class ShopRepository {
  constructor(
    @InjectRepository(ShopModel) private readonly model: Repository<ShopModel>,
  ) {}

  create(name: string): Promise<ShopModel> {
    return this.model.save(this.model.create({ name }));
  }

  findById(id: string): Promise<ShopModel | null> {
    return this.model.findOneBy({ id });
  }
}
