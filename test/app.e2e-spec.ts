import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { initializeTransactionalContext } from 'typeorm-transactional';
import { AppModule } from '../src/app.module';

// The whole app against a real MySQL database: real transactions, real
// rollbacks, real row locks. Every test opens its own shop, so tests don't
// share data.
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

  const api = () => request(app.getHttpServer());

  async function openShop(name = 'Test shop'): Promise<string> {
    const res = await api().post('/api/shops').send({ name }).expect(201);
    return res.body.id;
  }

  type Row = { sku: string; name?: string; sellingPrice?: number; quantity: number; unitCost: number };

  function importDelivery(shopId: string, items: Row[]) {
    return api().post('/api/bulk-procurements').set('x-shop', shopId).send({ items });
  }

  async function stockItem(shopId: string, sku: string) {
    const res = await api().get('/api/stock-items').set('x-shop', shopId).expect(200);
    return res.body.find((item: { sku: string }) => item.sku === sku);
  }

  function sell(shopId: string, type: string, items: { stockItemId: string; quantity: number }[]) {
    return api().post('/api/sales').set('x-shop', shopId).send({ type, items });
  }

  async function ledger(shopId: string) {
    return (await api().get('/api/ledger').set('x-shop', shopId).expect(200)).body;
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

  // A shop with 5 x A (1000 each) and 1 x B (2500.50).
  async function shopWithStock() {
    const shopId = await openShop();
    await importDelivery(shopId, [
      { sku: 'A', name: 'Item A', sellingPrice: 1000, quantity: 5, unitCost: 700 },
      { sku: 'B', name: 'Item B', sellingPrice: 2500.5, quantity: 1, unitCost: 2000 },
    ]).expect(201);
    const a = await stockItem(shopId, 'A');
    const b = await stockItem(shopId, 'B');
    return { shopId, a: a.id as string, b: b.id as string };
  }

  // ---- tests -------------------------------------------------------------

  it('reports healthy', () => api().get('/api/health').expect(200, { status: 'ok' }));

  describe('the x-shop guard', () => {
    it('rejects a shop route without a valid x-shop header', async () => {
      await api().get('/api/stock-items').expect(400);
      await api().get('/api/stock-items').set('x-shop', 'not-a-uuid').expect(400);
    });

    it('rejects a shop that does not exist', () =>
      api().get('/api/stock-items').set('x-shop', '00000000-0000-4000-8000-000000000000').expect(404));
  });

  describe('stock', () => {
    it('starts a new stock item with no stock, and rejects a duplicate SKU', async () => {
      const shopId = await openShop();
      const created = await api()
        .post('/api/stock-items')
        .set('x-shop', shopId)
        .send({ sku: 'SUGAR', name: 'Sugar 1kg', sellingPrice: 4500 })
        .expect(201);
      expect(created.body.quantity).toBe(0);

      await api()
        .post('/api/stock-items')
        .set('x-shop', shopId)
        .send({ sku: 'SUGAR', name: 'Sugar again', sellingPrice: 4500 })
        .expect(409);
    });

    it('adds stock through a procurement', async () => {
      const shopId = await openShop();
      const item = await api()
        .post('/api/stock-items')
        .set('x-shop', shopId)
        .send({ sku: 'OIL', name: 'Oil 1L', sellingPrice: 9000 })
        .expect(201);

      const procurement = await api()
        .post('/api/procurements')
        .set('x-shop', shopId)
        .send({ stockItemId: item.body.id, quantity: 2.5, unitCost: 6900, supplier: 'Wholesaler' })
        .expect(201);
      expect(procurement.body.totalCost).toBe(17250);
      expect((await stockItem(shopId, 'OIL')).quantity).toBe(2.5);
    });
  });

  describe('bulk procurement (the coordinator)', () => {
    it('creates new stock items and tops up existing ones in one import', async () => {
      const shopId = await openShop();
      const res = await importDelivery(shopId, [
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
        { sku: 'RICE', quantity: 5, unitCost: 23500 },
      ]).expect(201);

      expect(res.body.createdItems).toBe(1);
      expect(res.body.procurements).toHaveLength(2);
      expect((await stockItem(shopId, 'RICE')).quantity).toBe(25);
    });

    it('rolls back every row when one row fails', async () => {
      const shopId = await openShop();
      await importDelivery(shopId, [
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
        { sku: 'NEW-WITHOUT-NAME', quantity: 1, unitCost: 100 },
      ]).expect(422);

      const items = await api().get('/api/stock-items').set('x-shop', shopId).expect(200);
      expect(items.body).toEqual([]);
      const procurements = await api().get('/api/procurements').set('x-shop', shopId).expect(200);
      expect(procurements.body).toEqual([]);
    });
  });

  describe('sales', () => {
    it('reduces stock, totals the lines, and reaches the ledger', async () => {
      const { shopId, a, b } = await shopWithStock();

      const sale = await sell(shopId, 'paid', [
        { stockItemId: a, quantity: 2 },
        { stockItemId: b, quantity: 1 },
      ]).expect(201);

      expect(sale.body.total).toBe(4500.5);
      expect(sale.body.amountPaid).toBe(4500.5);
      expect(sale.body.lines).toHaveLength(2);
      expect((await stockItem(shopId, 'A')).quantity).toBe(3);
      expect((await stockItem(shopId, 'B')).quantity).toBe(0);

      const book = await eventually(() => ledger(shopId), (l) => l.entries.length === 1);
      expect(book.entries[0]).toMatchObject({ source: 'sale', sourceId: sale.body.id, amount: 4500.5 });
      expect(book.balance).toBe(4500.5);
    });

    it('rolls back the whole sale when one item is short', async () => {
      const { shopId, a, b } = await shopWithStock();

      const res = await sell(shopId, 'paid', [
        { stockItemId: a, quantity: 1 },
        { stockItemId: b, quantity: 2 },
      ]).expect(409);
      expect(res.body.error).toBe('InsufficientStockError');

      // Item A was reduced inside the transaction; the rollback put it back.
      expect((await stockItem(shopId, 'A')).quantity).toBe(5);
      expect((await api().get('/api/sales').set('x-shop', shopId)).body).toEqual([]);
      expect((await ledger(shopId)).entries).toEqual([]);
    });

    it('prices a quotation without touching stock or the ledger', async () => {
      const { shopId, a } = await shopWithStock();

      const quote = await sell(shopId, 'quotation', [{ stockItemId: a, quantity: 50 }]).expect(201);
      expect(quote.body.total).toBe(50000);
      expect((await stockItem(shopId, 'A')).quantity).toBe(5);

      // Give a (wrong) event time to arrive, then check nothing did.
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect((await ledger(shopId)).entries).toEqual([]);
    });

    it('records a credit sale as unpaid', async () => {
      const { shopId, a } = await shopWithStock();

      const sale = await sell(shopId, 'credit', [{ stockItemId: a, quantity: 1 }]).expect(201);
      expect(sale.body.amountPaid).toBe(0);

      const book = await eventually(() => ledger(shopId), (l) => l.entries.length === 1);
      expect(book.entries[0].description).toBe('Credit sale (paid 0 of 1000)');
    });

    it('lets only one of two concurrent sales take the last units', async () => {
      const { shopId, b } = await shopWithStock();

      const results = await Promise.all([
        sell(shopId, 'paid', [{ stockItemId: b, quantity: 1 }]),
        sell(shopId, 'paid', [{ stockItemId: b, quantity: 1 }]),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect((await stockItem(shopId, 'B')).quantity).toBe(0);
    });

    it('lists the sales that contain a stock item, from the sale module', async () => {
      const { shopId, a, b } = await shopWithStock();
      const withA = await sell(shopId, 'paid', [{ stockItemId: a, quantity: 1 }]).expect(201);
      await sell(shopId, 'paid', [{ stockItemId: b, quantity: 1 }]).expect(201);

      const res = await api().get(`/api/stock-items/${a}/sales`).set('x-shop', shopId).expect(200);
      expect(res.body.map((s: { id: string }) => s.id)).toEqual([withA.body.id]);
    });

    it("never lets one shop sell another shop's stock", async () => {
      const { a } = await shopWithStock();
      const otherShop = await openShop('Other shop');

      await sell(otherShop, 'paid', [{ stockItemId: a, quantity: 1 }]).expect(404);
      await api().get(`/api/stock-items/${a}`).set('x-shop', otherShop).expect(404);
    });

    it('validates the request body', async () => {
      const { shopId, a } = await shopWithStock();
      await sell(shopId, 'barter', [{ stockItemId: a, quantity: 1 }]).expect(400);
      await sell(shopId, 'paid', []).expect(400);
      await sell(shopId, 'paid', [{ stockItemId: a, quantity: -1 }]).expect(400);
    });
  });

  describe('expenses', () => {
    it('reach the ledger as money out', async () => {
      const shopId = await openShop();
      await api()
        .post('/api/expenses')
        .set('x-shop', shopId)
        .send({ description: 'Rent', amount: 150000 })
        .expect(201);

      const book = await eventually(() => ledger(shopId), (l) => l.entries.length === 1);
      expect(book.entries[0]).toMatchObject({ source: 'expense', amount: -150000 });
      expect(book.balance).toBe(-150000);
    });
  });
});
