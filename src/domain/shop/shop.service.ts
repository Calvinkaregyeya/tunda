import { Injectable } from '@nestjs/common';
import { ShopModel } from '../../model';
import { ShopNotFoundError } from './shop.errors';
import { ShopRepository } from './shop.repo';

// The shop: every submodule depends on it, and it depends on none of them.
@Injectable()
export class ShopService {
  constructor(private readonly shopRepository: ShopRepository) {}

  open(name: string): Promise<ShopModel> {
    return this.shopRepository.create(name);
  }

  async get(id: string): Promise<ShopModel> {
    const shop = await this.shopRepository.findById(id);
    if (!shop) throw new ShopNotFoundError(id);
    return shop;
  }
}
