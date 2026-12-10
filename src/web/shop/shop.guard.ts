import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { Request } from 'express';
import { ShopRepository } from '../../domain/shop/shop.repo';

export type ShopRequest = Request & { shopId: string };

// Every route that works on one shop's data uses this guard. It reads the shop
// from the `x-shop` header, checks it exists, and puts its id on the request.
// (Tunda has no logins: in a real app this is also where you'd check that the
// caller belongs to the shop.)
@Injectable()
export class ShopGuard implements CanActivate {
  constructor(private readonly shopRepository: ShopRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ShopRequest>();
    const shopId = request.header('x-shop');
    if (!shopId || !isUUID(shopId)) {
      throw new BadRequestException('The x-shop header must be a shop id (UUID)');
    }
    if (!(await this.shopRepository.findById(shopId))) {
      throw new NotFoundException(`Shop ${shopId} was not found`);
    }
    request.shopId = shopId;
    return true;
  }
}
