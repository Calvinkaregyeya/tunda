// @Transactional() is a no-op here: this spec is about what ShopService decides.
jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { ShopModel, UserShopModel } from '../../../../../../model';
import { userTestKit } from '../../../core/test/user-test-kit';
import { PhoneTakenError } from '../../../core/user.errors';
import { ShopNotFoundError } from '../shop.errors';
import { ShopRepository } from '../shop.repo';
import { ShopService } from '../shop.service';
import { UserShopRepository } from '../user-shop.repo';

describe('ShopService', () => {
  const joseph = { phone: '+256772000002', name: 'Joseph', password: 'joseph first pass' };

  // Rose owns Nakato Traders and works in its kiosk; Okello has an account of his own.
  async function setup() {
    const kit = userTestKit();
    const rose = await kit.seed('+256772000001', 'correct horse', 'Nakato Traders');
    const okello = await kit.seed('+256772000009', 'okello pass', 'Okello Hardware');

    const shops = [
      Object.assign(new ShopModel(), { id: 'shop-1', name: 'Kiosk', accountId: rose.account.id }),
    ];
    const shopUsers: { userId: string; shopId: string }[] = [
      { userId: rose.user.id, shopId: 'shop-1' },
    ];

    const shopRepository = {
      create: jest.fn(async (name: string, accountId: string) => {
        const shop = Object.assign(new ShopModel(), { id: `shop-${shops.length + 1}`, name, accountId });
        shops.push(shop);
        return shop;
      }),
      findForUser: jest.fn(
        async (id: string, accountId: string, userId: string) =>
          shops.find(
            (s) =>
              s.id === id &&
              s.accountId === accountId &&
              shopUsers.some((u) => u.shopId === id && u.userId === userId),
          ) ?? null,
      ),
    };
    const userShopRepository = {
      create: jest.fn(async (userId: string, shopId: string) => {
        shopUsers.push({ userId, shopId });
        return Object.assign(new UserShopModel(), { userId, shopId, createdAt: new Date() });
      }),
      findUsers: jest.fn(async (shopId: string) =>
        shopUsers
          .filter((u) => u.shopId === shopId)
          .map((u) =>
            Object.assign(new UserShopModel(), {
              ...u,
              user: kit.users.find((user) => user.id === u.userId),
              createdAt: new Date(),
            }),
          ),
      ),
    };
    const service = new ShopService(
      shopRepository as unknown as ShopRepository,
      userShopRepository as unknown as UserShopRepository,
      kit.memberCreation,
    );
    return { kit, service, rose, okello, shopUsers, userShopRepository };
  }

  it('puts the user who opens a shop in it, inside their account', async () => {
    const { service, rose, shopUsers } = await setup();
    const shop = await service.open('Corner shop', rose.account.id, rose.user.id);

    expect(shop.accountId).toBe(rose.account.id);
    expect(shopUsers).toContainEqual({ userId: rose.user.id, shopId: shop.id });
  });

  it("hides a shop from someone who doesn't work in it, and from other accounts", async () => {
    const { service, rose, okello } = await setup();
    await expect(service.get('shop-1', rose.account.id, rose.user.id)).resolves.toMatchObject({
      id: 'shop-1',
    });
    await expect(service.get('shop-1', okello.account.id, okello.user.id)).rejects.toBeInstanceOf(
      ShopNotFoundError,
    );
    await expect(service.get('shop-1', okello.account.id, rose.user.id)).rejects.toBeInstanceOf(
      ShopNotFoundError,
    );
  });

  it("adding someone to a shop creates them as a member of the shop's account", async () => {
    const { kit, service, rose, shopUsers } = await setup();
    const added = await service.addUser('shop-1', rose.account.id, rose.user.id, joseph);

    expect(added).toMatchObject({ phone: '+256772000002', name: 'Joseph' });
    expect(shopUsers).toContainEqual({ userId: added.userId, shopId: 'shop-1' });
    expect(kit.links).toContainEqual(
      expect.objectContaining({ userId: added.userId, accountId: rose.account.id, role: 'member' }),
    );
    await expect(service.users('shop-1', rose.account.id, rose.user.id)).resolves.toHaveLength(2);
  });

  it('refuses a phone number that already belongs to a user, and adds nobody to the shop', async () => {
    const { service, rose, userShopRepository } = await setup();

    await expect(
      service.addUser('shop-1', rose.account.id, rose.user.id, { ...joseph, phone: '+256772000009' }),
    ).rejects.toBeInstanceOf(PhoneTakenError);
    expect(userShopRepository.create).not.toHaveBeenCalled();
  });

  it("doesn't let someone outside the shop add people to it", async () => {
    const { kit, service, okello } = await setup();

    await expect(
      service.addUser('shop-1', okello.account.id, okello.user.id, joseph),
    ).rejects.toBeInstanceOf(ShopNotFoundError);
    expect(kit.users.map((u) => u.phone)).not.toContain('+256772000002');
  });
});
