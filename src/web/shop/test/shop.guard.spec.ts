import {
  BadRequestException,
  ExecutionContext,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserShopRepository } from '../../../domain/shop/user-shop.repo';
import { ShopGuard } from '../shop.guard';

describe('ShopGuard', () => {
  const SHOP = '6f1c2a4e-8b3d-4c5e-9f60-7a8b9c0d1e2f';

  // Rose owns SHOP; nobody else owns anything.
  const userShopRepository = {
    isOwner: jest.fn(async (userId: string, shopId: string) => userId === 'rose' && shopId === SHOP),
  };
  const guard = new ShopGuard(userShopRepository as unknown as UserShopRepository);

  function contextFor(user: { id: string } | undefined, xShop?: string) {
    const request: Record<string, unknown> = {
      user,
      header: (name: string) => (name === 'x-shop' ? xShop : undefined),
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  }

  it("lets an owner in and puts the shop's id on the request", async () => {
    const { context, request } = contextFor({ id: 'rose' }, SHOP);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.shopId).toBe(SHOP);
  });

  it("answers 404 for a shop the caller doesn't own, as if it didn't exist", async () => {
    const { context, request } = contextFor({ id: 'joseph' }, SHOP);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(NotFoundException);
    expect(request.shopId).toBeUndefined();
  });

  it('needs an x-shop header holding a UUID', async () => {
    await expect(guard.canActivate(contextFor({ id: 'rose' }).context)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      guard.canActivate(contextFor({ id: 'rose' }, 'shop-1').context),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a request nobody signed in to', async () => {
    await expect(guard.canActivate(contextFor(undefined, SHOP).context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
