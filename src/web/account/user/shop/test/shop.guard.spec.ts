import { BadRequestException, ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ShopRepository } from '../../../../../domain/account/user/shop/core/shop.repo';
import { AccountGuard } from '../../../account.guard';
import { ShopGuard } from '../shop.guard';

describe('ShopGuard', () => {
  const SHOP = '6f1c2a4e-8b3d-4c5e-9f60-7a8b9c0d1e2f';
  const ACCOUNT = '0b8e7d6c-5a4f-4e3d-9c2b-1a0f9e8d7c6b';
  const OTHER_ACCOUNT = '1c9f8e7d-6b5a-4f4e-8d3c-2b1a0f9e8d7c';

  // SHOP is in ACCOUNT, and Rose works in it; nobody else works anywhere.
  const shopRepository = {
    existsForUser: jest.fn(
      async (shopId: string, accountId: string, userId: string) =>
        shopId === SHOP && accountId === ACCOUNT && userId === 'rose',
    ),
  };
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) };
  const guard = new ShopGuard(
    new AccountGuard(reflector as unknown as Reflector),
    shopRepository as unknown as ShopRepository,
  );

  function contextFor(userId: string, accountId: string | null, xShop?: string) {
    const request: Record<string, unknown> = {
      user: { id: userId, phone: '+256772000001', accountId, accountRole: accountId && 'member' },
      header: (name: string) => (name === 'x-shop' ? xShop : undefined),
    };
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  }

  it("lets someone who works in the shop in, and puts the shop's id on the request", async () => {
    const { context, request } = contextFor('rose', ACCOUNT, SHOP);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.shopId).toBe(SHOP);
  });

  it("answers 404 for a shop the caller doesn't work in, as if it didn't exist", async () => {
    const { context, request } = contextFor('joseph', ACCOUNT, SHOP);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(NotFoundException);
    expect(request.shopId).toBeUndefined();
  });

  it("answers 404 for the caller's shop when the token is for another account", async () => {
    await expect(
      guard.canActivate(contextFor('rose', OTHER_ACCOUNT, SHOP).context),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('needs a token that has chosen an account', async () => {
    await expect(guard.canActivate(contextFor('rose', null, SHOP).context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('needs an x-shop header holding a UUID', async () => {
    await expect(guard.canActivate(contextFor('rose', ACCOUNT).context)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      guard.canActivate(contextFor('rose', ACCOUNT, 'shop-1').context),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
