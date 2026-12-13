import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { UserShopRepository } from '../../domain/shop/user-shop.repo';
import type { AuthRequest } from '../auth/auth.guard';

export type ShopRequest = AuthRequest & { shopId: string };

// Every route that works on one shop's data uses this guard. It runs after the
// global AuthGuard, so it knows who is calling. It reads the shop from the
// `x-shop` header, checks the caller is one of its owners, and puts its id on
// the request.
//
// A shop the caller doesn't own gets the same 404 as one that doesn't exist, so
// nobody can find out which shop ids are real.
@Injectable()
export class ShopGuard implements CanActivate {
  constructor(private readonly userShopRepository: UserShopRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ShopRequest>();
    if (!request.user) {
      // Only happens if a route is both @Public() and shop-scoped, which is a bug.
      throw new UnauthorizedException('Sign in to reach a shop');
    }

    const shopId = request.header('x-shop');
    if (!shopId || !isUUID(shopId)) {
      throw new BadRequestException('The x-shop header must be a shop id (UUID)');
    }
    if (!(await this.userShopRepository.isOwner(request.user.id, shopId))) {
      throw new NotFoundException(`Shop ${shopId} was not found`);
    }
    request.shopId = shopId;
    return true;
  }
}
