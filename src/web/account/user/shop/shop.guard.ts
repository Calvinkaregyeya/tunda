import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { ShopRepository } from '../../../../domain/account/user/shop/core/shop.repo';
import type { AuthRequest } from '../../../auth/auth.guard';
import { AccountGuard, type CurrentAccount } from '../../account.guard';

export type ShopRequest = AuthRequest & { account: CurrentAccount; shopId: string };

// Every route that works on one shop's data uses this guard. A shop sits inside
// an account, so the guard first runs AccountGuard (the token must have chosen
// an account, and @AccountRoles is enforced). Then it reads the shop from the
// `x-shop` header, checks the shop is in that account and the caller works in
// it, and puts its id on the request.
//
// A shop the caller can't reach gets the same 404 as one that doesn't exist, so
// nobody can find out which shop ids are real.
@Injectable()
export class ShopGuard implements CanActivate {
  constructor(
    private readonly accountGuard: AccountGuard,
    private readonly shopRepository: ShopRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    this.accountGuard.canActivate(context);
    const request = context.switchToHttp().getRequest<ShopRequest>();

    const shopId = request.header('x-shop');
    if (!shopId || !isUUID(shopId)) {
      throw new BadRequestException('The x-shop header must be a shop id (UUID)');
    }
    if (!(await this.shopRepository.existsForUser(shopId, request.account.id, request.user.id))) {
      throw new NotFoundException(`Shop ${shopId} was not found`);
    }
    request.shopId = shopId;
    return true;
  }
}
