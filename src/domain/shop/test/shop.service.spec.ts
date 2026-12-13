// @Transactional() is a no-op here: this spec is about what ShopService decides.
jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { ShopModel, UserModel, UserShopModel } from '../../../model';
import { UserRepository } from '../../auth/user.repo';
import { AlreadyShopOwnerError, OwnerNotRegisteredError, ShopNotFoundError } from '../shop.errors';
import { ShopRepository } from '../shop.repo';
import { ShopService } from '../shop.service';
import { UserShopRepository } from '../user-shop.repo';

describe('ShopService', () => {
  const rose = Object.assign(new UserModel(), { id: 'rose', email: 'rose@example.com', name: 'Rose' });
  const joseph = Object.assign(new UserModel(), {
    id: 'joseph',
    email: 'joseph@example.com',
    name: 'Joseph',
  });

  // Shops and owners in memory: shop-1 is owned by Rose.
  function setup() {
    const shops = [Object.assign(new ShopModel(), { id: 'shop-1', name: 'Kiosk' })];
    const owners: { userId: string; shopId: string }[] = [{ userId: 'rose', shopId: 'shop-1' }];

    const shopRepository = {
      create: jest.fn(async (name: string) => {
        const shop = Object.assign(new ShopModel(), { id: `shop-${shops.length + 1}`, name });
        shops.push(shop);
        return shop;
      }),
      findForOwner: jest.fn(async (id: string, userId: string) =>
        owners.some((o) => o.shopId === id && o.userId === userId)
          ? (shops.find((s) => s.id === id) ?? null)
          : null,
      ),
    };
    const userShopRepository = {
      create: jest.fn(async (userId: string, shopId: string) => {
        owners.push({ userId, shopId });
        return Object.assign(new UserShopModel(), { userId, shopId, createdAt: new Date() });
      }),
      isOwner: jest.fn(async (userId: string, shopId: string) =>
        owners.some((o) => o.userId === userId && o.shopId === shopId),
      ),
    };
    const userRepository = {
      findByEmail: jest.fn(
        async (email: string) => [rose, joseph].find((u) => u.email === email) ?? null,
      ),
    };
    const service = new ShopService(
      shopRepository as unknown as ShopRepository,
      userShopRepository as unknown as UserShopRepository,
      userRepository as unknown as UserRepository,
    );
    return { service, owners, userShopRepository };
  }

  it('makes the user who opens a shop its first owner', async () => {
    const { service, owners } = setup();
    const shop = await service.open('Corner shop', 'joseph');

    expect(owners).toContainEqual({ userId: 'joseph', shopId: shop.id });
  });

  it("hides a shop from someone who doesn't own it", async () => {
    const { service } = setup();
    await expect(service.get('shop-1', 'rose')).resolves.toMatchObject({ id: 'shop-1' });
    await expect(service.get('shop-1', 'joseph')).rejects.toBeInstanceOf(ShopNotFoundError);
  });

  it('lets an owner add another registered user as an owner', async () => {
    const { service, owners } = setup();
    const added = await service.addOwner('shop-1', 'rose', ' Joseph@Example.com ');

    expect(added).toMatchObject({ userId: 'joseph', email: 'joseph@example.com' });
    expect(owners).toContainEqual({ userId: 'joseph', shopId: 'shop-1' });
  });

  it("doesn't let a non-owner add owners", async () => {
    const { service, userShopRepository } = setup();
    await expect(
      service.addOwner('shop-1', 'joseph', 'joseph@example.com'),
    ).rejects.toBeInstanceOf(ShopNotFoundError);
    expect(userShopRepository.create).not.toHaveBeenCalled();
  });

  it('refuses an email with no account', async () => {
    const { service } = setup();
    await expect(
      service.addOwner('shop-1', 'rose', 'stranger@example.com'),
    ).rejects.toBeInstanceOf(OwnerNotRegisteredError);
  });

  it('refuses to add the same owner twice', async () => {
    const { service } = setup();
    await expect(service.addOwner('shop-1', 'rose', 'rose@example.com')).rejects.toBeInstanceOf(
      AlreadyShopOwnerError,
    );
  });
});
