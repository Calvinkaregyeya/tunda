import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { initializeTransactionalContext } from 'typeorm-transactional';
import { AppModule } from '../src/app.module';

// The whole app against a real MySQL database: real transactions, real
// rollbacks, real row locks. Every test registers its own users and opens its
// own shops, so tests don't share data.
describe('Tunda (end to end)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    initializeTransactionalContext();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  // ---- helpers ----------------------------------------------------------

  const PASSWORD = 'correct horse battery';
  const api = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

  interface Caller {
    token: string;
    userId: string;
    email: string;
  }

  async function register(name = 'Owner'): Promise<Caller> {
    const email = `${name.toLowerCase()}-${randomUUID()}@example.com`;
    const res = await api()
      .post('/api/auth/register')
      .send({ email, name, password: PASSWORD })
      .expect(201);
    return { token: res.body.data.accessToken, userId: res.body.data.user.id, email };
  }

  async function openShop(caller: Caller, name = 'Test shop'): Promise<string> {
    const res = await api().post('/api/shops').set(bearer(caller.token)).send({ name }).expect(201);
    return res.body.data.id;
  }

  // Requests to one shop's routes: signed in as `caller`, with x-shop set.
  function inShop(caller: Caller, shopId: string) {
    const headers = { ...bearer(caller.token), 'x-shop': shopId };
    return {
      get: (url: string) => api().get(url).set(headers),
      post: (url: string, body: object) => api().post(url).set(headers).send(body),
    };
  }
  type Shop = ReturnType<typeof inShop>;

  type Row = { sku: string; name?: string; sellingPrice?: number; quantity: number; unitCost: number };

  const importDelivery = (shop: Shop, items: Row[]) => shop.post('/api/bulk-procurements', { items });

  async function stockItem(shop: Shop, sku: string) {
    const res = await shop.get('/api/stock-items').expect(200);
    return res.body.data.find((item: { sku: string }) => item.sku === sku);
  }

  const sell = (shop: Shop, type: string, items: { stockItemId: string; quantity: number }[]) =>
    shop.post('/api/sales', { type, items });

  async function ledger(shop: Shop) {
    return (await shop.get('/api/ledger').expect(200)).body.data;
  }

  // The ledger hears about sales through an event fired after the commit, so
  // its entries can land a moment after the response.
  async function eventually<T>(read: () => Promise<T>, done: (value: T) => boolean): Promise<T> {
    const deadline = Date.now() + 5000;
    for (;;) {
      const value = await read();
      if (done(value) || Date.now() > deadline) return value;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  // A signed-in owner with a shop holding 5 x A (1000 each) and 1 x B (2500.50).
  async function shopWithStock() {
    const owner = await register();
    const shopId = await openShop(owner);
    const shop = inShop(owner, shopId);
    await importDelivery(shop, [
      { sku: 'A', name: 'Item A', sellingPrice: 1000, quantity: 5, unitCost: 700 },
      { sku: 'B', name: 'Item B', sellingPrice: 2500.5, quantity: 1, unitCost: 2000 },
    ]).expect(201);
    const a = (await stockItem(shop, 'A')).id as string;
    const b = (await stockItem(shop, 'B')).id as string;
    return { owner, shopId, shop, a, b };
  }

  // ---- tests -------------------------------------------------------------

  it('reports healthy without signing in, inside the success envelope', () =>
    api()
      .get('/api/health')
      .expect(200, { success: true, message: 'Operation successful', data: { status: 'ok' } }));

  describe('auth', () => {
    it('registers a user and gives back an access token, never the password', async () => {
      const email = `rose-${randomUUID()}@example.com`;
      const res = await api()
        .post('/api/auth/register')
        .send({ email: email.toUpperCase(), name: 'Rose', password: PASSWORD })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Account created');
      expect(res.body.data.accessToken).toEqual(expect.any(String));
      expect(res.body.data.user).toMatchObject({ email, name: 'Rose' });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|scrypt/);
    });

    it('refuses a second account for the same email, whatever its case', async () => {
      const rose = await register('Rose');
      await api()
        .post('/api/auth/register')
        .send({ email: rose.email.toUpperCase(), name: 'Rose again', password: PASSWORD })
        .expect(409);
    });

    it('signs in, and the token says who you are', async () => {
      const rose = await register('Rose');
      const login = await api()
        .post('/api/auth/login')
        .send({ email: rose.email, password: PASSWORD })
        .expect(200);
      expect(login.body.message).toBe('Signed in');

      const me = await api().get('/api/auth/me').set(bearer(login.body.data.accessToken)).expect(200);
      expect(me.body.data).toMatchObject({ id: rose.userId, email: rose.email });
    });

    it('gives the same 401 for a wrong password and an unknown email', async () => {
      const rose = await register('Rose');
      const wrongPassword = await api()
        .post('/api/auth/login')
        .send({ email: rose.email, password: 'not the password' })
        .expect(401);
      const unknownEmail = await api()
        .post('/api/auth/login')
        .send({ email: `nobody-${randomUUID()}@example.com`, password: PASSWORD })
        .expect(401);

      expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
    });

    it('needs a valid token on every other route', async () => {
      await api().get('/api/shops').expect(401);
      await api().get('/api/shops').set(bearer('not-a-token')).expect(401);
      await api().get('/api/shops').set({ authorization: 'Basic abc' }).expect(401);
    });

    it('validates sign-up', async () => {
      await api()
        .post('/api/auth/register')
        .send({ email: 'not-an-email', name: 'Rose', password: PASSWORD })
        .expect(400);
      await api()
        .post('/api/auth/register')
        .send({ email: `rose-${randomUUID()}@example.com`, name: 'Rose', password: 'short' })
        .expect(400);
    });
  });

  describe('shops and their owners', () => {
    it('opens a shop owned by the caller, and lists only their own shops', async () => {
      const rose = await register('Rose');
      const joseph = await register('Joseph');

      const opened = await api()
        .post('/api/shops')
        .set(bearer(rose.token))
        .send({ name: "Rose's kiosk" })
        .expect(201);
      expect(opened.body.message).toBe('Shop opened');
      await openShop(joseph, "Joseph's shop");

      const mine = await api().get('/api/shops').set(bearer(rose.token)).expect(200);
      expect(mine.body.data.map((s: { name: string }) => s.name)).toEqual(["Rose's kiosk"]);
    });

    it("answers 404 for someone else's shop, by id or through x-shop", async () => {
      const rose = await register('Rose');
      const joseph = await register('Joseph');
      const shopId = await openShop(rose);

      await api().get(`/api/shops/${shopId}`).set(bearer(joseph.token)).expect(404);
      await inShop(joseph, shopId).get('/api/stock-items').expect(404);
    });

    it('lets an owner add another registered user, who can then use the shop', async () => {
      const rose = await register('Rose');
      const joseph = await register('Joseph');
      const stranger = await register('Stranger');
      const shopId = await openShop(rose);

      const added = await api()
        .post(`/api/shops/${shopId}/owners`)
        .set(bearer(rose.token))
        .send({ email: joseph.email })
        .expect(201);
      expect(added.body.message).toBe('Owner added');

      // Joseph can now reach the shop; the stranger still can't.
      await inShop(joseph, shopId)
        .post('/api/stock-items', { sku: 'TEA', name: 'Tea 250g', sellingPrice: 3500 })
        .expect(201);
      await inShop(stranger, shopId).get('/api/stock-items').expect(404);

      const owners = await api().get(`/api/shops/${shopId}/owners`).set(bearer(joseph.token)).expect(200);
      expect(owners.body.data.map((o: { userId: string }) => o.userId)).toEqual([
        rose.userId,
        joseph.userId,
      ]);
    });

    it('refuses an unknown email, a repeat owner, and a non-owner adding owners', async () => {
      const rose = await register('Rose');
      const joseph = await register('Joseph');
      const shopId = await openShop(rose);
      const addOwner = (by: Caller, email: string) =>
        api().post(`/api/shops/${shopId}/owners`).set(bearer(by.token)).send({ email });

      await addOwner(rose, `nobody-${randomUUID()}@example.com`).expect(404);
      await addOwner(rose, rose.email).expect(409);
      await addOwner(joseph, joseph.email).expect(404);
    });
  });

  describe('the x-shop guard', () => {
    it('needs an x-shop header holding a shop id', async () => {
      const rose = await register('Rose');
      await api().get('/api/stock-items').set(bearer(rose.token)).expect(400);
      await inShop(rose, 'not-a-uuid').get('/api/stock-items').expect(400);
    });

    it('rejects a shop that does not exist', async () => {
      const rose = await register('Rose');
      await inShop(rose, '00000000-0000-4000-8000-000000000000').get('/api/stock-items').expect(404);
    });
  });

  describe('stock', () => {
    it('starts a new stock item with no stock, and rejects a duplicate SKU', async () => {
      const owner = await register();
      const shop = inShop(owner, await openShop(owner));

      const created = await shop
        .post('/api/stock-items', { sku: 'SUGAR', name: 'Sugar 1kg', sellingPrice: 4500 })
        .expect(201);
      expect(created.body.message).toBe('Stock item created');
      expect(created.body.data.quantity).toBe(0);

      await shop
        .post('/api/stock-items', { sku: 'SUGAR', name: 'Sugar again', sellingPrice: 4500 })
        .expect(409);
    });

    it('adds stock through a procurement', async () => {
      const owner = await register();
      const shop = inShop(owner, await openShop(owner));
      const item = await shop
        .post('/api/stock-items', { sku: 'OIL', name: 'Oil 1L', sellingPrice: 9000 })
        .expect(201);

      const procurement = await shop
        .post('/api/procurements', {
          stockItemId: item.body.data.id,
          quantity: 2.5,
          unitCost: 6900,
          supplier: 'Wholesaler',
        })
        .expect(201);
      expect(procurement.body.data.totalCost).toBe(17250);
      expect((await stockItem(shop, 'OIL')).quantity).toBe(2.5);
    });
  });

  describe('bulk procurement (the coordinator)', () => {
    it('creates new stock items and tops up existing ones in one import', async () => {
      const owner = await register();
      const shop = inShop(owner, await openShop(owner));
      const res = await importDelivery(shop, [
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
        { sku: 'RICE', quantity: 5, unitCost: 23500 },
      ]).expect(201);

      expect(res.body.data.createdItems).toBe(1);
      expect(res.body.data.procurements).toHaveLength(2);
      expect((await stockItem(shop, 'RICE')).quantity).toBe(25);
    });

    it('rolls back every row when one row fails', async () => {
      const owner = await register();
      const shop = inShop(owner, await openShop(owner));
      await importDelivery(shop, [
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
        { sku: 'NEW-WITHOUT-NAME', quantity: 1, unitCost: 100 },
      ]).expect(422);

      expect((await shop.get('/api/stock-items').expect(200)).body.data).toEqual([]);
      expect((await shop.get('/api/procurements').expect(200)).body.data).toEqual([]);
    });
  });

  describe('sales', () => {
    it('reduces stock, totals the lines, and reaches the ledger', async () => {
      const { shop, a, b } = await shopWithStock();

      const sale = await sell(shop, 'paid', [
        { stockItemId: a, quantity: 2 },
        { stockItemId: b, quantity: 1 },
      ]).expect(201);

      expect(sale.body.message).toBe('Sale created');
      expect(sale.body.data.total).toBe(4500.5);
      expect(sale.body.data.amountPaid).toBe(4500.5);
      expect(sale.body.data.lines).toHaveLength(2);
      expect((await stockItem(shop, 'A')).quantity).toBe(3);
      expect((await stockItem(shop, 'B')).quantity).toBe(0);

      const book = await eventually(() => ledger(shop), (l) => l.entries.length === 1);
      expect(book.entries[0]).toMatchObject({
        source: 'sale',
        sourceId: sale.body.data.id,
        amount: 4500.5,
      });
      expect(book.balance).toBe(4500.5);
    });

    it('rolls back the whole sale when one item is short (errors are not wrapped)', async () => {
      const { shop, a, b } = await shopWithStock();

      const res = await sell(shop, 'paid', [
        { stockItemId: a, quantity: 1 },
        { stockItemId: b, quantity: 2 },
      ]).expect(409);
      expect(res.body).toMatchObject({ statusCode: 409, error: 'InsufficientStockError' });

      // Item A was reduced inside the transaction; the rollback put it back.
      expect((await stockItem(shop, 'A')).quantity).toBe(5);
      expect((await shop.get('/api/sales').expect(200)).body.data).toEqual([]);
      expect((await ledger(shop)).entries).toEqual([]);
    });

    it('prices a quotation without touching stock or the ledger', async () => {
      const { shop, a } = await shopWithStock();

      const quote = await sell(shop, 'quotation', [{ stockItemId: a, quantity: 50 }]).expect(201);
      expect(quote.body.data.total).toBe(50000);
      expect((await stockItem(shop, 'A')).quantity).toBe(5);

      // Give a (wrong) event time to arrive, then check nothing did.
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect((await ledger(shop)).entries).toEqual([]);
    });

    it('records a credit sale as unpaid', async () => {
      const { shop, a } = await shopWithStock();

      const sale = await sell(shop, 'credit', [{ stockItemId: a, quantity: 1 }]).expect(201);
      expect(sale.body.data.amountPaid).toBe(0);

      const book = await eventually(() => ledger(shop), (l) => l.entries.length === 1);
      expect(book.entries[0].description).toBe('Credit sale (paid 0 of 1000)');
    });

    it('lets only one of two concurrent sales take the last units', async () => {
      const { shop, b } = await shopWithStock();

      const results = await Promise.all([
        sell(shop, 'paid', [{ stockItemId: b, quantity: 1 }]),
        sell(shop, 'paid', [{ stockItemId: b, quantity: 1 }]),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect((await stockItem(shop, 'B')).quantity).toBe(0);
    });

    it('lists the sales that contain a stock item, from the sale module', async () => {
      const { shop, a, b } = await shopWithStock();
      const withA = await sell(shop, 'paid', [{ stockItemId: a, quantity: 1 }]).expect(201);
      await sell(shop, 'paid', [{ stockItemId: b, quantity: 1 }]).expect(201);

      const res = await shop.get(`/api/stock-items/${a}/sales`).expect(200);
      expect(res.body.data.map((s: { id: string }) => s.id)).toEqual([withA.body.data.id]);
    });

    it("never lets one shop sell another shop's stock", async () => {
      const { a } = await shopWithStock();
      const other = await register('Other');
      const otherShop = inShop(other, await openShop(other, 'Other shop'));

      await sell(otherShop, 'paid', [{ stockItemId: a, quantity: 1 }]).expect(404);
      await otherShop.get(`/api/stock-items/${a}`).expect(404);
    });

    it('validates the request body', async () => {
      const { shop, a } = await shopWithStock();
      await sell(shop, 'barter', [{ stockItemId: a, quantity: 1 }]).expect(400);
      await sell(shop, 'paid', []).expect(400);
      await sell(shop, 'paid', [{ stockItemId: a, quantity: -1 }]).expect(400);
    });
  });

  describe('expenses', () => {
    it('reach the ledger as money out', async () => {
      const owner = await register();
      const shop = inShop(owner, await openShop(owner));
      const expense = await shop
        .post('/api/expenses', { description: 'Rent', amount: 150000 })
        .expect(201);
      expect(expense.body.message).toBe('Expense recorded');

      const book = await eventually(() => ledger(shop), (l) => l.entries.length === 1);
      expect(book.entries[0]).toMatchObject({ source: 'expense', amount: -150000 });
      expect(book.balance).toBe(-150000);
    });
  });
});
