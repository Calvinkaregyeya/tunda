import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Workbook } from 'exceljs';
import { initializeTransactionalContext } from 'typeorm-transactional';
import { AppModule } from '../src/app.module';
import { EventBus, ProcurementCompletedEvent } from '../src/events';

// The whole app against a real MySQL database: real transactions, real
// rollbacks, real row locks. Every test signs up its own users and opens its
// own shops, so tests don't share data.
describe('Tunda (end to end)', () => {
  let app: INestApplication;
  let events: EventBus;

  beforeAll(async () => {
    initializeTransactionalContext();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    events = app.get(EventBus);
  });

  afterAll(async () => {
    await app?.close();
  });

  // ---- helpers ----------------------------------------------------------

  const PASSWORD = 'correct horse battery';
  const api = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

  // A phone number no other test has used. The database is reset every run.
  let phones = 0;
  const newPhone = () => `+256700${String(++phones).padStart(6, '0')}`;

  // A signed-in user whose token is for one account.
  interface Caller {
    token: string;
    userId: string;
    phone: string;
    accountId: string;
  }

  async function signUp(name = 'Owner'): Promise<Caller> {
    const phone = newPhone();
    const res = await api()
      .post('/api/auth/signup')
      .send({ phone, name, password: PASSWORD, accountName: `${name}'s business` })
      .expect(201);
    const { accessToken, user, account } = res.body.data;
    return { token: accessToken, userId: user.id, phone, accountId: account.id };
  }

  async function login(phone: string, password = PASSWORD) {
    return (await api().post('/api/auth/login').send({ phone, password }).expect(200)).body.data;
  }

  async function selectAccount(token: string, accountId: string): Promise<string> {
    const res = await api()
      .post('/api/auth/select-account')
      .set(bearer(token))
      .send({ accountId })
      .expect(200);
    return res.body.data.accessToken;
  }

  async function openShop(caller: Caller, name = 'Test shop'): Promise<string> {
    const res = await api().post('/api/shops').set(bearer(caller.token)).send({ name }).expect(201);
    return res.body.data.id;
  }

  const addUser = (by: Caller, shopId: string, body: { phone: string; name: string; password: string }) =>
    api().post(`/api/shops/${shopId}/users`).set(bearer(by.token)).send(body);

  // An owner adds a new user to their shop; the new user signs in and picks the account.
  async function addToShop(owner: Caller, shopId: string, name = 'Joseph'): Promise<Caller> {
    const phone = newPhone();
    const added = await addUser(owner, shopId, { phone, name, password: PASSWORD }).expect(201);
    const { accessToken } = await login(phone);
    return {
      token: await selectAccount(accessToken, owner.accountId),
      userId: added.body.data.userId,
      phone,
      accountId: owner.accountId,
    };
  }

  // Requests to one shop's routes: signed in as `caller`, with x-shop set.
  function inShop(caller: Pick<Caller, 'token'>, shopId: string) {
    const headers = { ...bearer(caller.token), 'x-shop': shopId };
    return {
      get: (url: string) => api().get(url).set(headers),
      post: (url: string, body: object) => api().post(url).set(headers).send(body),
      // A multipart form: one file, plus any text fields.
      upload: (url: string, file: Buffer, filename: string, fields: Record<string, string> = {}) => {
        const req = api().post(url).set(headers);
        for (const [name, value] of Object.entries(fields)) req.field(name, value);
        return req.attach('file', file, filename);
      },
    };
  }
  type Shop = ReturnType<typeof inShop>;

  type Row = { sku: string; name?: string; sellingPrice?: number; quantity: number; unitCost: number };

  const DELIVERY_HEADERS = ['sku', 'name', 'sellingPrice', 'quantity', 'unitCost'] as const;

  // A delivery spreadsheet as a .csv file: one header row, then one row per item.
  function deliveryCsv(items: Row[], headers: readonly string[] = DELIVERY_HEADERS): Buffer {
    const cell = (value: unknown) =>
      value === undefined ? '' : `"${String(value).replace(/"/g, '""')}"`;
    const lines = items.map((item) =>
      headers.map((h) => cell(item[h as keyof Row])).join(','),
    );
    return Buffer.from([headers.join(','), ...lines].join('\n'));
  }

  const importDelivery = (shop: Shop, items: Row[], supplier?: string) =>
    shop.upload(
      '/api/bulk-procurements',
      deliveryCsv(items),
      'delivery.csv',
      supplier ? { supplier } : {},
    );

  async function stockItem(shop: Shop, sku: string) {
    const res = await shop.get('/api/stock-items').expect(200);
    return res.body.data.find((item: { sku: string }) => item.sku === sku);
  }

  const sell = (shop: Shop, type: string, items: { stockItemId: string; quantity: number }[]) =>
    shop.post('/api/sales', { type, items });

  async function ledger(shop: Shop) {
    return (await shop.get('/api/ledger').expect(200)).body.data;
  }

  // The ledger hears about sales through an event published after the commit,
  // so its entries can land a moment after the response. Wait for every event
  // in flight to reach its subscribers, then read it.
  async function settledLedger(shop: Shop) {
    await events.drain();
    return ledger(shop);
  }

  // Every ProcurementCompletedEvent for one shop that `action` leads to, once
  // each has reached its subscribers. Nothing in the app subscribes to it yet,
  // so the test subscribes for the length of the action.
  async function procurementEventsFrom(shopId: string, action: () => Promise<unknown>) {
    const heard: ProcurementCompletedEvent[] = [];
    const unsubscribe = events.subscribe(
      ProcurementCompletedEvent,
      (event) => {
        if (event.shopId === shopId) heard.push(event);
      },
      'test',
    );
    try {
      await action();
      await events.drain();
    } finally {
      unsubscribe();
    }
    return heard;
  }

  // A signed-in owner with a shop holding 5 x A (1000 each) and 1 x B (2500.50).
  async function shopWithStock() {
    const owner = await signUp();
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
    it('signs up a user who owns a new account, with a token already for it, never the password', async () => {
      const phone = newPhone();
      const res = await api()
        .post('/api/auth/signup')
        .send({
          phone: `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`,
          name: 'Rose',
          password: PASSWORD,
          accountName: 'Nakato Traders',
        })
        .expect(201);

      expect(res.body.message).toBe('Signed up');
      expect(res.body.data.user).toMatchObject({ phone, name: 'Rose' });
      expect(res.body.data.account).toMatchObject({ name: 'Nakato Traders', role: 'owner' });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|scrypt/);

      const current = await api()
        .get('/api/accounts/current')
        .set(bearer(res.body.data.accessToken))
        .expect(200);
      expect(current.body.data).toMatchObject({ name: 'Nakato Traders', role: 'owner' });
    });

    it('refuses a second user with the same phone number, however it is written (409)', async () => {
      const rose = await signUp('Rose');
      const res = await api()
        .post('/api/auth/signup')
        .send({
          phone: `${rose.phone.slice(0, 4)}-${rose.phone.slice(4)}`,
          name: 'Rose again',
          password: PASSWORD,
          accountName: 'Another business',
        })
        .expect(409);
      expect(res.body).toMatchObject({ statusCode: 409, error: 'PhoneTakenError' });
    });

    it('signs in with a token that can only choose an account, then selects one', async () => {
      const rose = await signUp('Rose');
      const signedIn = await login(rose.phone);
      expect(signedIn.accounts).toEqual([
        { id: rose.accountId, name: "Rose's business", role: 'owner' },
      ]);

      // Not inside an account yet: account routes say to choose one.
      await api().get('/api/shops').set(bearer(signedIn.accessToken)).expect(403);
      const me = await api().get('/api/auth/me').set(bearer(signedIn.accessToken)).expect(200);
      expect(me.body.data).toMatchObject({ id: rose.userId, phone: rose.phone });

      const token = await selectAccount(signedIn.accessToken, rose.accountId);
      await api().get('/api/shops').set(bearer(token)).expect(200);
    });

    it('gives the same 401 for a wrong password, an unknown phone and a malformed one', async () => {
      const rose = await signUp('Rose');
      const send = (phone: string, password: string) =>
        api().post('/api/auth/login').send({ phone, password }).expect(401);

      const messages = await Promise.all([
        send(rose.phone, 'not the password'),
        send(newPhone(), PASSWORD),
        send('not a phone', PASSWORD),
      ]);
      expect(new Set(messages.map((r) => r.body.message)).size).toBe(1);
    });

    it('needs a valid token on every other route', async () => {
      await api().get('/api/shops').expect(401);
      await api().get('/api/shops').set(bearer('not-a-token')).expect(401);
      await api().get('/api/shops').set({ authorization: 'Basic abc' }).expect(401);
    });

    it('validates sign-up', async () => {
      const valid = { phone: newPhone(), name: 'Rose', password: PASSWORD, accountName: 'Shop' };
      await api().post('/api/auth/signup').send({ ...valid, accountName: undefined }).expect(400);
      await api().post('/api/auth/signup').send({ ...valid, password: 'short' }).expect(400);
      // Well-formed text, but not a phone number: the domain refuses it.
      const res = await api().post('/api/auth/signup').send({ ...valid, phone: '0772 000 001' }).expect(422);
      expect(res.body.error).toBe('InvalidPhoneError');
    });
  });

  describe('accounts', () => {
    it('lets a user be in more than one account: they open another and switch to it', async () => {
      const rose = await signUp('Rose');
      await openShop(rose, 'Kiosk');

      const opened = await api()
        .post('/api/accounts')
        .set(bearer(rose.token))
        .send({ name: 'Nakato Wholesale' })
        .expect(201);
      expect(opened.body.data).toMatchObject({ name: 'Nakato Wholesale', role: 'owner' });

      const mine = await api().get('/api/accounts').set(bearer(rose.token)).expect(200);
      expect(mine.body.data.map((a: { name: string }) => a.name)).toEqual([
        "Rose's business",
        'Nakato Wholesale',
      ]);

      // The second account has its own shops: none yet.
      const wholesale = await selectAccount(rose.token, opened.body.data.id);
      const shops = await api().get('/api/shops').set(bearer(wholesale)).expect(200);
      expect(shops.body.data).toEqual([]);
    });

    it("answers 404 for an account the caller isn't in", async () => {
      const rose = await signUp('Rose');
      const okello = await signUp('Okello');
      await api()
        .post('/api/auth/select-account')
        .set(bearer(rose.token))
        .send({ accountId: okello.accountId })
        .expect(404);
    });

    it('lists who is in the current account, with their roles', async () => {
      const rose = await signUp('Rose');
      const joseph = await addToShop(rose, await openShop(rose));

      const res = await api().get('/api/accounts/current/users').set(bearer(joseph.token)).expect(200);
      expect(res.body.data.map((m: { phone: string; role: string }) => [m.phone, m.role])).toEqual([
        [rose.phone, 'owner'],
        [joseph.phone, 'member'],
      ]);
    });
  });

  describe('shops and their users', () => {
    it('opens a shop in the current account, and lists only that account’s shops', async () => {
      const rose = await signUp('Rose');
      const okello = await signUp('Okello');

      const opened = await api()
        .post('/api/shops')
        .set(bearer(rose.token))
        .send({ name: "Rose's kiosk" })
        .expect(201);
      expect(opened.body.message).toBe('Shop opened');
      await openShop(okello, "Okello's hardware");

      const mine = await api().get('/api/shops').set(bearer(rose.token)).expect(200);
      expect(mine.body.data.map((s: { name: string }) => s.name)).toEqual(["Rose's kiosk"]);
    });

    it("answers 404 for another account's shop, by id or through x-shop", async () => {
      const rose = await signUp('Rose');
      const okello = await signUp('Okello');
      const shopId = await openShop(rose);

      await api().get(`/api/shops/${shopId}`).set(bearer(okello.token)).expect(404);
      await inShop(okello, shopId).get('/api/stock-items').expect(404);
    });

    it('lets an owner add a new user to a shop, who signs in and uses it', async () => {
      const rose = await signUp('Rose');
      const shopId = await openShop(rose);

      const phone = newPhone();
      const added = await addUser(rose, shopId, { phone, name: 'Joseph', password: PASSWORD }).expect(201);
      expect(added.body.message).toBe('User added');
      expect(added.body.data).toMatchObject({ phone, name: 'Joseph' });

      const signedIn = await login(phone);
      expect(signedIn.accounts).toEqual([
        { id: rose.accountId, name: "Rose's business", role: 'member' },
      ]);
      const joseph = { token: await selectAccount(signedIn.accessToken, rose.accountId) };
      await inShop(joseph, shopId)
        .post('/api/stock-items', { sku: 'TEA', name: 'Tea 250g', sellingPrice: 3500 })
        .expect(201);

      const users = await api().get(`/api/shops/${shopId}/users`).set(bearer(joseph.token)).expect(200);
      expect(users.body.data.map((u: { phone: string }) => u.phone)).toEqual([rose.phone, phone]);
    });

    it("refuses to add a phone number that already belongs to a user, in any account (409)", async () => {
      const rose = await signUp('Rose');
      const okello = await signUp('Okello');
      const shopId = await openShop(rose);

      for (const phone of [okello.phone, rose.phone]) {
        const res = await addUser(rose, shopId, { phone, name: 'Again', password: PASSWORD }).expect(409);
        expect(res.body.error).toBe('PhoneTakenError');
      }
      const users = await api().get(`/api/shops/${shopId}/users`).set(bearer(rose.token)).expect(200);
      expect(users.body.data).toHaveLength(1);
    });

    it('lets only account owners open shops and add people', async () => {
      const rose = await signUp('Rose');
      const shopId = await openShop(rose);
      const joseph = await addToShop(rose, shopId);

      await api().post('/api/shops').set(bearer(joseph.token)).send({ name: 'Mine' }).expect(403);
      await addUser(joseph, shopId, { phone: newPhone(), name: 'Friend', password: PASSWORD }).expect(403);
    });

    it("keeps a member out of the account's other shops", async () => {
      const rose = await signUp('Rose');
      const kiosk = await openShop(rose, 'Kiosk');
      const store = await openShop(rose, 'Store');
      const joseph = await addToShop(rose, kiosk);

      const shops = await api().get('/api/shops').set(bearer(joseph.token)).expect(200);
      expect(shops.body.data.map((s: { name: string }) => s.name)).toEqual(['Kiosk']);
      await inShop(joseph, store).get('/api/stock-items').expect(404);
    });
  });

  describe('the x-shop guard', () => {
    it('needs an x-shop header holding a shop id', async () => {
      const rose = await signUp('Rose');
      await api().get('/api/stock-items').set(bearer(rose.token)).expect(400);
      await inShop(rose, 'not-a-uuid').get('/api/stock-items').expect(400);
    });

    it('rejects a shop that does not exist', async () => {
      const rose = await signUp('Rose');
      await inShop(rose, '00000000-0000-4000-8000-000000000000').get('/api/stock-items').expect(404);
    });

    it('needs a token that has chosen an account', async () => {
      const rose = await signUp('Rose');
      const shopId = await openShop(rose);
      const { accessToken } = await login(rose.phone);
      await inShop({ token: accessToken }, shopId).get('/api/stock-items').expect(403);
    });
  });

  describe('stock', () => {
    it('starts a new stock item with no stock, and rejects a duplicate SKU', async () => {
      const owner = await signUp();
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

    it('adds stock through a procurement, and publishes ProcurementCompleted', async () => {
      const owner = await signUp();
      const shopId = await openShop(owner);
      const shop = inShop(owner, shopId);
      const item = await shop
        .post('/api/stock-items', { sku: 'OIL', name: 'Oil 1L', sellingPrice: 9000 })
        .expect(201);

      let procurementId = '';
      const heard = await procurementEventsFrom(shopId, async () => {
        const procurement = await shop
          .post('/api/procurements', {
            stockItemId: item.body.data.id,
            quantity: 2.5,
            unitCost: 6900,
            supplier: 'Wholesaler',
          })
          .expect(201);
        expect(procurement.body.data.totalCost).toBe(17250);
        procurementId = procurement.body.data.id;
      });

      expect((await stockItem(shop, 'OIL')).quantity).toBe(2.5);
      expect(heard).toHaveLength(1);
      expect(heard[0]).toMatchObject({
        procurementId,
        stockItemId: item.body.data.id,
        quantity: 2.5,
        totalCost: 17250,
      });
    });
  });

  describe('bulk procurement (the coordinator)', () => {
    it('creates new stock items and tops up existing ones in one import', async () => {
      const owner = await signUp();
      const shop = inShop(owner, await openShop(owner));
      const res = await importDelivery(shop, [
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
        { sku: 'RICE', quantity: 5, unitCost: 23500 },
      ]).expect(201);

      expect(res.body.data.createdItems).toBe(1);
      expect(res.body.data.procurements).toHaveLength(2);
      expect((await stockItem(shop, 'RICE')).quantity).toBe(25);
    });

    it('imports a .xlsx file too, with the supplier from the form', async () => {
      const owner = await signUp();
      const shop = inShop(owner, await openShop(owner));
      const workbook = new Workbook();
      workbook.addWorksheet('Delivery').addRows([
        ['SKU', 'Name', 'Selling price', 'Quantity', 'Unit cost'],
        ['OIL', 'Oil 1L', 9000, 12, 7000],
        ['SALT', 'Salt 500g', 1500, 30, 1000],
      ]);
      const file = Buffer.from(await workbook.xlsx.writeBuffer());

      const res = await shop
        .upload('/api/bulk-procurements', file, 'delivery.xlsx', { supplier: 'Kampala Wholesalers' })
        .expect(201);

      expect(res.body.message).toBe('Delivery imported');
      expect(res.body.data.createdItems).toBe(2);
      expect(res.body.data.procurements.map((p: { supplier: string }) => p.supplier)).toEqual([
        'Kampala Wholesalers',
        'Kampala Wholesalers',
      ]);
      expect((await stockItem(shop, 'OIL')).quantity).toBe(12);
      expect((await stockItem(shop, 'SALT')).quantity).toBe(30);
    });

    it('publishes ProcurementCompleted for every row, once the whole import commits', async () => {
      const owner = await signUp();
      const shopId = await openShop(owner);
      const shop = inShop(owner, shopId);

      let procurementIds: string[] = [];
      const heard = await procurementEventsFrom(shopId, async () => {
        const res = await importDelivery(shop, [
          { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
          { sku: 'RICE', quantity: 5, unitCost: 23500 },
        ]).expect(201);
        procurementIds = res.body.data.procurements.map((p: { id: string }) => p.id);
      });

      expect(heard.map((e) => e.procurementId).sort()).toEqual([...procurementIds].sort());
      expect(heard.map((e) => e.totalCost).sort((a, b) => a - b)).toEqual([117500, 480000]);
    });

    it('rolls back every row when one row fails, and publishes nothing', async () => {
      const owner = await signUp();
      const shopId = await openShop(owner);
      const shop = inShop(owner, shopId);

      const heard = await procurementEventsFrom(shopId, async () => {
        // The first row is received, and its event waits for a commit that never comes.
        const res = await importDelivery(shop, [
          { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
          { sku: 'NEW-WITHOUT-NAME', quantity: 1, unitCost: 100 },
        ]).expect(422);
        expect(res.body.error).toBe('MissingStockItemDetailsError');
      });

      expect(heard).toEqual([]);
      expect((await shop.get('/api/stock-items').expect(200)).body.data).toEqual([]);
      expect((await shop.get('/api/procurements').expect(200)).body.data).toEqual([]);
    });

    it('refuses a negative quantity, which would take stock out, and rolls back', async () => {
      const owner = await signUp();
      const shop = inShop(owner, await openShop(owner));
      const res = await importDelivery(shop, [
        { sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 24000 },
        { sku: 'RICE', quantity: -5, unitCost: 24000 },
      ]).expect(422);
      expect(res.body.error).toBe('InvalidProcurementError');

      expect((await shop.get('/api/stock-items').expect(200)).body.data).toEqual([]);
    });

    it('refuses a file it cannot use before touching stock (422)', async () => {
      const owner = await signUp();
      const shop = inShop(owner, await openShop(owner));
      const withoutCost = deliveryCsv(
        [{ sku: 'RICE', name: 'Rice 5kg', sellingPrice: 28000, quantity: 20, unitCost: 0 }],
        ['sku', 'name', 'sellingPrice', 'quantity'],
      );

      const missingColumn = await shop
        .upload('/api/bulk-procurements', withoutCost, 'delivery.csv')
        .expect(422);
      expect(missingColumn.body).toEqual({
        statusCode: 422,
        error: 'InvalidSpreadsheetError',
        message: 'The first row needs these columns: unitCost',
      });

      const notASpreadsheet = await shop
        .upload('/api/bulk-procurements', Buffer.from('%PDF-1.7'), 'delivery.pdf')
        .expect(422);
      expect(notASpreadsheet.body.error).toBe('InvalidSpreadsheetError');

      expect((await shop.get('/api/stock-items').expect(200)).body.data).toEqual([]);
    });

    it('needs a file (400), and refuses one over 1 MB (413)', async () => {
      const owner = await signUp();
      const shop = inShop(owner, await openShop(owner));

      await shop.post('/api/bulk-procurements', { supplier: 'No file' }).expect(400);
      await shop
        .upload('/api/bulk-procurements', Buffer.alloc(1024 * 1024 + 1, 'a'), 'delivery.csv')
        .expect(413);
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

      const book = await settledLedger(shop);
      expect(book.entries).toHaveLength(1);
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
      expect((await settledLedger(shop)).entries).toEqual([]);
    });

    it('prices a quotation without touching stock or the ledger', async () => {
      const { shop, a } = await shopWithStock();

      const quote = await sell(shop, 'quotation', [{ stockItemId: a, quantity: 50 }]).expect(201);
      expect(quote.body.data.total).toBe(50000);
      expect((await stockItem(shop, 'A')).quantity).toBe(5);

      // Nothing in flight could still reach the ledger.
      expect((await settledLedger(shop)).entries).toEqual([]);
    });

    it('records a credit sale as unpaid', async () => {
      const { shop, a } = await shopWithStock();

      const sale = await sell(shop, 'credit', [{ stockItemId: a, quantity: 1 }]).expect(201);
      expect(sale.body.data.amountPaid).toBe(0);

      const book = await settledLedger(shop);
      expect(book.entries).toHaveLength(1);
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
      const other = await signUp('Other');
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
      const owner = await signUp();
      const shop = inShop(owner, await openShop(owner));
      const expense = await shop
        .post('/api/expenses', { description: 'Rent', amount: 150000 })
        .expect(201);
      expect(expense.body.message).toBe('Expense recorded');

      const book = await settledLedger(shop);
      expect(book.entries).toHaveLength(1);
      expect(book.entries[0]).toMatchObject({ source: 'expense', amount: -150000 });
      expect(book.balance).toBe(-150000);
    });
  });
});
