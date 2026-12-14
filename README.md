# Tunda

A small, runnable retail API that goes with a blog post about **which module may depend on
which**. It is a cut-down version of a production retail ERP, keeping only the parts the post
talks about: accounts, users, shops, stock, procurement, sales, a ledger and expenses.

Everything runs in Docker: the API, MySQL, and the tests.

```bash
docker compose up --build
```

Then open the API docs at <http://localhost:3000/docs>.

---

## What the code shows

Three ways for modules to work together without depending on each other in both directions.

```mermaid
flowchart TD
    user[user] -->|belongs to accounts| account[account]
    auth[auth] -->|signs users up and in| user
    shop[shop] -->|its people are users| user
    sale[sale] -->|reduces stock| stock[stock]
    procurement[procurement] -->|increases stock| stock
    bulk["bulk-procurement<br/>(coordinator)"] --> stock
    bulk --> procurement
    bulk -->|reads the delivery file| integrations[("src/integrations<br/>spreadsheet reader")]
    sale -. SaleCompleted .-> events[("src/events")]
    procurement -. ProcurementCompleted .-> events
    expenses[expenses] -. ExpenseRecorded .-> events
    ledger[ledger] -. subscribes .-> events
```

Solid arrows are imports. Dotted arrows go through `src/events/`, so the modules at either end
never import each other. Stock, ledger and expenses also depend on `shop` (left off the diagram).
`src/integrations/` sits outside the domain: it deals with things from outside the app, like an
uploaded spreadsheet, and imports nothing from `domain/`.

### 1. One-way dependencies: sale → stock, shop → user → account

A sale reduces stock, so `sale` depends on `stock`. `stock` never imports anything from `sale`:
a stock item has no relation to sales, and the stock module would still make sense if sales were
deleted.

When a question starts from a stock item but is about sales, like *"which sales included this
item?"*, the answer is a list of sales, so the sale module serves it:

```
GET /api/stock-items/:stockItemId/sales   → src/web/account/user/shop/stock/sale/stock-item-sales.controller.ts
```

Creating a sale runs in one transaction
([`sale.service.ts`](src/domain/account/user/shop/stock/sale/core/sale.service.ts)):

1. create the sale,
2. reduce the stock of each item (atomically, `quantity >= requested`, so two sales can't both
   take the last unit),
3. create a line for each item at today's selling price,
4. set the total to the sum of the lines.

If any item is short, the whole sale rolls back, including the stock already taken for earlier
items.

The three kinds of sale share all of these steps, so they are one abstract strategy
([`sale-creation.strategy.ts`](src/domain/account/user/shop/stock/sale/core/strategies/sale-creation.strategy.ts))
with three small subclasses. A factory picks one from the request's `type`:

| type        | reduces stock | amount paid | publishes `SaleCompleted` |
| ----------- | ------------- | ----------- | ------------------------- |
| `paid`      | yes           | the total   | yes                       |
| `credit`    | yes           | 0           | yes                       |
| `quotation` | no            | 0           | no                        |

**The same rule higher up: accounts, then users, then shops.** An account is the business. A user
can be in many accounts, and an account has many users, through a `user_accounts` link table
that also holds the user's role (`owner` or `member`). A shop belongs to an account, and its
people are users, through a `user_shops` link table.

Which module owns each link? The one that depends on the other. Users depend on accounts, so
[`user-account.repo.ts`](src/domain/account/user/core/user-account.repo.ts) lives in the user
module. Shops depend on users, so [`user-shop.repo.ts`](src/domain/account/user/shop/core/user-shop.repo.ts)
lives in the shop module, exactly as the sale line (`sale_stock_items`) lives in the sale module
and not in stock. `AccountModel` has no relation to users, and `UserModel` has none to shops,
just as `StockItemModel` has none to sales.

**Two ways to create a user, one strategy.** A user is created by signing up (they get a new
account and own it) or by an owner adding them to a shop (they join that account as a member).
Both check the phone number, hash the password, save the user and put them in an account; they
differ only in which account and which role. So they are one abstract strategy,
[`user-creation.strategy.ts`](src/domain/account/user/core/strategies/user-creation.strategy.ts),
with two subclasses. Unlike sales, nothing at runtime chooses between them: auth calls
`OwnerCreationStrategy` and the shop calls `MemberCreationStrategy`, by name, so there is no
factory.

### 2. A coordinator: bulk-procurement

Importing a supplier's delivery spreadsheet creates any stock items that don't exist yet **and**
records a procurement for every row. That needs both `stock` and `procurement`, and neither of them
should know about the other's half of the job.

So [`BulkProcurementService`](src/domain/account/user/shop/stock/procurement/bulk-procurement/core/bulk-procurement.service.ts)
sits above both, and it only calls services:

```ts
@Transactional() // all rows or none: one bad row rolls back every row before it
async import(shopId: string, file: SpreadsheetFile, supplier?: string) {
  const rows = await this.spreadsheetReader.read(file, DELIVERY_COLUMNS); // 1. read the rows
  let createdItems = 0;
  const procurements: ProcurementModel[] = [];
  for (const row of rows) {
    // 2. find or create: an SKU already in stock comes back as it is
    const { item, created } = await this.stockService.findOrCreate({
      shopId, sku: row.sku, name: row.name, sellingPrice: row.sellingPrice,
    });
    if (created) createdItems++;
    // 3. receive: joins the import's transaction
    procurements.push(await this.procurementService.receive(shopId, {
      stockItemId: item.id, quantity: row.quantity, unitCost: row.unitCost, supplier,
    }));
  }
  return { createdItems, procurements };
}
```

It decides the order of the steps, and the rules stay where they belong:

- **Reading the file** is the [`SpreadsheetReader`](src/integrations/spreadsheet/spreadsheet.reader.ts)'s
  job, in `src/integrations/`, outside the domain. It reads `.xlsx` and `.csv` with
  [exceljs](https://github.com/exceljs/exceljs) and knows nothing about deliveries: the coordinator
  passes the columns it wants (`DELIVERY_COLUMNS`) and gets typed rows back. A file it can't use (the
  wrong format, a missing column, a cell that isn't a number) is a 422 `InvalidSpreadsheetError`,
  with the row number, before any row is imported.
- **Finding or creating the SKU** is stock's rule (`StockService.findOrCreate`): an SKU already in
  the shop comes back as it is, and a new one needs a name and a selling price.
  `POST /stock-items` still refuses a duplicate SKU.
- **Receiving the stock** is procurement's (`ProcurementService.receive`): it refuses a quantity
  that isn't above 0, which would otherwise take stock out, adds the rest to the item, and
  publishes a `ProcurementCompletedEvent` for after the commit.

```ts
// ProcurementService, inside the import's transaction
this.events.publishAfterCommit(
  new ProcurementCompletedEvent(shopId, procurement.id, item.id, procurement.quantity, procurement.totalCost),
);
```

Nothing imports the coordinator. The whole import is one transaction: if row 7 is bad, rows 1–6
are undone too, and so are their events. Each row's event waits for the import to commit, so a
rolled-back import publishes nothing. The coordinator doesn't publish anything itself: receiving
stock is procurement's, so its event is too, and a single `POST /procurements` publishes the same
event.

### 3. Events: sale → ledger, through publish/subscribe

When a sale completes, the ledger records the money. The sale doesn't need to wait for that, and
it shouldn't know the ledger exists. So `SaleService` publishes a `SaleCompletedEvent` to the
[event bus](src/events/event-bus.ts), and the
[ledger listener](src/domain/account/user/shop/ledger/core/ledger.listener.ts) subscribes to it.

```ts
// Sale, inside its transaction
this.events.publishAfterCommit(new SaleCompletedEvent(shopId, sale.id, 'paid', total, total));

// The ledger
@Subscribe(SaleCompletedEvent)
async onSaleCompleted(event: SaleCompletedEvent) { ... }
```

- **Events live in [`src/events/`](src/events), outside `domain/`.** The publisher and the
  subscriber share only the event class and the bus, never each other's modules.
- **An event's class is its topic.** There are no string names to keep in sync. `@Subscribe()`
  checks at compile time that the method takes that event, and `EventsModule` finds every
  `@Subscribe()` method when the app starts.
- **[emittery](https://github.com/sindresorhus/emittery) delivers them**, behind the bus:
  nothing outside [`event-bus.ts`](src/events/event-bus.ts) imports it. The bus gives each
  event class a symbol of its own as emittery's event name.
- **`publish(event)` waits for every subscriber**, one after another, in the order they
  subscribed (emittery's `emitSerial`).
- **A failing subscriber doesn't fail the publisher.** emittery stops at the first subscriber
  that throws, so the bus wraps each one: it logs which subscriber failed on which event and runs
  the rest. Under test the default flips to throwing, so a broken subscriber fails the test
  instead of being one more line in the log.
- **Events from inside a transaction are published after it commits** (`publishAfterCommit`),
  and dropped if it rolls back. The ledger never hears about a sale that was rolled back, and the
  sale doesn't wait for the ledger.
- **`drain()` waits for every event still in flight**, including ones that subscribers publish
  in turn. The end-to-end tests drain before reading the ledger instead of polling it, and Nest
  drains on shutdown, so `docker stop` doesn't cut an event off.
- **The ledger is idempotent**: `(source, sourceId)` is unique, so the same event recorded twice
  makes one entry.
- **It's in-process.** The bus is a tool for keeping modules apart, not a message broker: events
  don't leave the process and aren't stored. A production system that can't lose one would write
  it to an outbox table in the same transaction and publish from there.

Expenses work the same way: `ExpenseRecordedEvent` → the ledger records money out.

Procurement publishes `ProcurementCompletedEvent` the same way, and nothing subscribes to it yet.
That's the point of publishing: procurement doesn't know or care who listens, so a module that
wants to hear about deliveries later (paying suppliers, say) subscribes without procurement
changing.

---

## Accounts, signing in, shops, and responses

- **Users are known by their phone number**, in international format (`+256772000001`). No two
  users share one: signing up, or being added to a shop, with a number that's taken answers
  **409**, however the number is written.
- **Signing up** (`POST /api/auth/signup`) creates the user and a new account they own, and the
  token it returns is already for that account.
- **Signing in** (`POST /api/auth/login`) returns a token that isn't for any account yet, and the
  accounts you're in. **`POST /api/auth/select-account`** returns a token for one of them, carrying
  your role in it. This is how osebo does it: the account is in the token, not in a header.
- **A user can be in many accounts.** `POST /api/accounts` opens another one, which you own.
- **Every route needs a signed-in caller** (`Authorization: Bearer <token>`) unless it is marked
  `@Public()`. Only `/health`, `/auth/signup` and `/auth/login` are. The guard that checks this,
  [`AuthGuard`](src/web/auth/auth.guard.ts), is registered for every route in `app.module.ts`.
- **Routes inside an account use [`AccountGuard`](src/web/account/account.guard.ts).** It needs a
  token that has chosen an account (otherwise **403**), and enforces `@AccountRoles('owner')`:
  only owners open shops and add people.
- **Shop routes also need an `x-shop` header.** [`ShopGuard`](src/web/account/user/shop/shop.guard.ts)
  runs `AccountGuard` first, then checks the shop is in that account and the caller works in it.
  A shop you can't reach answers 404, the same as one that doesn't exist.
- **Whoever opens a shop works in it.** An owner adds people with
  `POST /api/shops/:id/users` (phone, name, first password): that creates a new user, a member of
  the account, working in that shop. They sign in with that phone and password.
- **Access tokens** are JWTs signed with `JWT_SECRET`, valid for a day. Passwords are hashed with
  scrypt from Node's own `crypto`.
- **Every successful response has the same shape**, added by
  [`SuccessResponseInterceptor`](src/web/success-response.interceptor.ts):

  ```json
  { "success": true, "message": "Sale created", "data": { "id": "…", "total": 4500.5 } }
  ```

  A route sets its message with `@ResponseMessage('…')`; otherwise it is
  `"Operation successful"`. Errors are not wrapped: they keep `{ statusCode, error, message }`.
- **Errors**: the domain throws errors in business terms, and
  [`DomainErrorFilter`](src/web/domain-error.filter.ts) turns them into status codes. Under it,
  [`DatabaseErrorFilter`](src/web/database-error.filter.ts) is a safety net for constraints the
  database enforced but no repository turned into a domain error: a duplicate becomes 409, a
  missing or still-used reference 422 or 409, a value that doesn't fit 422, without sending SQL or
  values to the client, and it logs a warning so the missing domain error gets noticed.
  [`IntegrationErrorFilter`](src/web/integration-error.filter.ts) does the same for the
  integrations layer: input from outside the app that it can't use, like a broken spreadsheet,
  is a 422.

---

## Folder layout

```
src/
├── main.ts                      # starts the transactional context, then Nest
├── app.module.ts                # global guard, interceptor, filters and pipe
├── config/                      # database and JWT options, the TypeORM CLI data source
├── migrations/                  # generated from the models
├── model/                       # TypeORM entities (*.model.ts)
├── database/                    # MySQL error codes, for repositories and DatabaseErrorFilter
├── events/                      # the event bus and event classes, shared by publishers and subscribers
├── integrations/                # things from outside the app, outside the domain
│   └── spreadsheet/             #   reads uploaded .xlsx and .csv files into typed rows
├── domain/                      # the business rules: services, repositories, errors
│   ├── domain.error.ts          # NotFound / Conflict / Invalid / Unauthenticated base errors
│   └── account/
│       ├── core/                # accounts
│       └── user/
│           ├── core/            # users, phones, passwords, who is in which account,
│           │   └── strategies/  #   and the two ways to create a user
│           ├── auth/            # sign-up, sign-in, choosing an account, access tokens
│           └── shop/
│               ├── core/        # shops, and who works in which shop
│               ├── stock/
│               │   ├── core/
│               │   ├── procurement/
│               │   │   ├── core/
│               │   │   └── bulk-procurement/
│               │   │       └── core/            # the coordinator
│               │   └── sale/
│               │       └── core/                # strategies/ (paid, credit, quotation), factories/
│               ├── ledger/
│               │   └── core/                    # subscribes to events
│               └── expenses/
│                   └── core/
└── web/                         # HTTP: controllers, DTOs, Nest modules, in the same tree as domain/
    ├── domain-error.filter.ts   # NotFound → 404, Conflict → 409, Invalid → 422, Unauthenticated → 401
    ├── database-error.filter.ts # the safety net under it
    ├── success-response.interceptor.ts   # { success, message, data }
    ├── health/
    ├── auth/                    # AuthGuard (every route), @Public(), @CurrentUser()
    └── account/
        ├── account.module.ts
        ├── account.guard.ts     # the token must have chosen an account; @AccountRoles
        └── user/
            ├── user.module.ts
            ├── auth/            # signup, login, select-account, me
            └── shop/
                ├── shop.module.ts
                ├── shop.guard.ts            # x-shop: in this account, and you work in it?
                ├── stock/
                │   ├── procurement/
                │   │   └── bulk-procurement/
                │   └── sale/
                ├── ledger/
                └── expenses/
```

**The tree is the dependency rule: a module may depend only on its ancestors, never on its
children or its siblings.** User sits under account because users belong to accounts; the account
can't see users. Auth and shop both sit under user: each depends on users, and neither knows the
other. Sale sits under stock because it depends on stock. Bulk-procurement sits under
procurement, and both things it uses (procurement and stock) are above it. The one way across the
tree is `src/events/`.

**In `domain/`, a module is a folder holding `core/` and its child modules, side by side.**
`core/` holds the module's own services, repositories and errors, so a module's own files never
mix with the modules that depend on it. Auth is the exception: its service and errors sit
directly in `auth/`.

`web/` repeats the same tree, so each Nest module imports only the modules above it. A module
importing one of its children would be a cycle waiting to happen. `web/auth/` holds only what
every route needs (the global `AuthGuard` and its decorators); the auth module itself is under
the user.

`domain/` knows nothing about HTTP. Its services throw domain errors, and the filters in `web/`
turn them into status codes.

---

## Running it

You need Docker. Nothing else.

```bash
docker compose up --build -d
```

This starts MySQL 8.0 and the API. The API runs every pending migration when it starts.

| What        | Where                                                          |
| ----------- | -------------------------------------------------------------- |
| API         | <http://localhost:3000/api>                                    |
| Swagger UI  | <http://localhost:3000/docs> (sign up, then **Authorize** with the token and a shop id) |
| Health      | <http://localhost:3000/api/health>                             |
| MySQL       | `localhost:3308`, user `root`, password `tunda`, database `tunda` |

To change a port, the database password or `JWT_SECRET`, copy `.env.example` to `.env` and edit
it. The compose file has a development `JWT_SECRET`; set your own anywhere that matters.

Stop it with `docker compose down`, or `docker compose down -v` to delete the data too.

If you ran an earlier version of Tunda (users signed in by email), start from an empty database
with `docker compose down -v`: the migration that moves users to phone numbers can't keep users
that have none.

### Try it

These commands use [`jq`](https://jqlang.org) to keep the token and ids.

```bash
API=http://localhost:3000/api
JSON='content-type: application/json'
ROSE_PHONE="+2567720$RANDOM"
JOSEPH_PHONE="+2567721$RANDOM"

# Sign up: Rose gets a new account she owns, and a token already for it
SIGNUP=$(curl -s -X POST $API/auth/signup -H "$JSON" \
  -d "{\"phone\":\"$ROSE_PHONE\",\"name\":\"Rose\",\"password\":\"correct horse battery\",\"accountName\":\"Nakato Traders\"}")
echo "$SIGNUP" | jq '{message, account: .data.account}'
TOKEN=$(echo "$SIGNUP" | jq -r .data.accessToken)
ACCOUNT=$(echo "$SIGNUP" | jq -r .data.account.id)
AUTH="authorization: Bearer $TOKEN"

# Open a shop in the account: Rose works in it
SHOP=$(curl -s -X POST $API/shops -H "$AUTH" -H "$JSON" -d '{"name":"Corner shop"}' | jq -r .data.id)

# Import a delivery spreadsheet: creates both items and records three procurements (the
# coordinator). A .xlsx file with the same columns works too.
cat > delivery.csv <<'CSV'
sku,name,sellingPrice,quantity,unitCost
RICE-5KG,Rice 5kg,28000,20,24000
SUGAR-1KG,Sugar 1kg,4500,2,3800
RICE-5KG,,,5,23500
CSV
curl -s -X POST $API/bulk-procurements -H "$AUTH" -H "x-shop: $SHOP" \
  -F file=@delivery.csv -F supplier="Kampala Wholesalers" \
  | jq '{message, createdItems: .data.createdItems, procurements: (.data.procurements | length)}'

RICE=$(curl -s $API/stock-items -H "$AUTH" -H "x-shop: $SHOP" | jq -r '.data[] | select(.sku=="RICE-5KG") | .id')
SUGAR=$(curl -s $API/stock-items -H "$AUTH" -H "x-shop: $SHOP" | jq -r '.data[] | select(.sku=="SUGAR-1KG") | .id')

# Sell 2 rice and 1 sugar: stock goes down, total = sum of lines
curl -s -X POST $API/sales -H "$AUTH" -H "x-shop: $SHOP" -H "$JSON" \
  -d "{\"type\":\"paid\",\"items\":[{\"stockItemId\":\"$RICE\",\"quantity\":2},{\"stockItemId\":\"$SUGAR\",\"quantity\":1}]}" \
  | jq '{message, type: .data.type, total: .data.total, amountPaid: .data.amountPaid}'

# Try to sell 1 rice and 5 sugar: only 1 sugar is left, so the whole sale is refused (409)
# and the rice is not taken either
curl -s -X POST $API/sales -H "$AUTH" -H "x-shop: $SHOP" -H "$JSON" \
  -d "{\"type\":\"paid\",\"items\":[{\"stockItemId\":\"$RICE\",\"quantity\":1},{\"stockItemId\":\"$SUGAR\",\"quantity\":5}]}" | jq
curl -s $API/stock-items -H "$AUTH" -H "x-shop: $SHOP" | jq '.data | map({sku, quantity})'

# A quotation is priced but takes nothing off the shelf
curl -s -X POST $API/sales -H "$AUTH" -H "x-shop: $SHOP" -H "$JSON" \
  -d "{\"type\":\"quotation\",\"items\":[{\"stockItemId\":\"$RICE\",\"quantity\":10}]}" | jq '.data | {type, total}'

# Every sale that included rice (served by the sale module, not stock)
curl -s $API/stock-items/$RICE/sales -H "$AUTH" -H "x-shop: $SHOP" | jq '.data | map({type, total})'

# Record an expense
curl -s -X POST $API/expenses -H "$AUTH" -H "x-shop: $SHOP" -H "$JSON" \
  -d '{"description":"Boda boda delivery","amount":5000}' | jq '.data | {description, amount}'

# The ledger heard about the paid sale and the expense through events, not the quotation
curl -s $API/ledger -H "$AUTH" -H "x-shop: $SHOP" | jq '.data | {balance, entries: (.entries | map({source, amount, description}))}'

# Rose adds Joseph to the shop: a new user, a member of her account
curl -s -X POST $API/shops/$SHOP/users -H "$AUTH" -H "$JSON" \
  -d "{\"phone\":\"$JOSEPH_PHONE\",\"name\":\"Joseph\",\"password\":\"joseph first pass\"}" | jq '{message, data}'

# Adding that phone number again, or Rose's, is a conflict (409)
curl -s -X POST $API/shops/$SHOP/users -H "$AUTH" -H "$JSON" \
  -d "{\"phone\":\"$ROSE_PHONE\",\"name\":\"Rose again\",\"password\":\"another password\"}" | jq

# Joseph signs in, picks Rose's account, and sees the shop
LOGIN=$(curl -s -X POST $API/auth/login -H "$JSON" \
  -d "{\"phone\":\"$JOSEPH_PHONE\",\"password\":\"joseph first pass\"}")
echo "$LOGIN" | jq '.data.accounts'
JOSEPH=$(curl -s -X POST $API/auth/select-account -H "authorization: Bearer $(echo "$LOGIN" | jq -r .data.accessToken)" \
  -H "$JSON" -d "{\"accountId\":\"$ACCOUNT\"}" | jq -r .data.accessToken)
curl -s $API/shops -H "authorization: Bearer $JOSEPH" | jq '.data | map(.name)'

# Joseph is a member, so he can't open shops (403)
curl -s -X POST $API/shops -H "authorization: Bearer $JOSEPH" -H "$JSON" -d '{"name":"Mine"}' | jq '{statusCode, message}'
```

---

## Tests

```bash
docker compose --profile test run --rm --build e2e
```

This runs the unit tests, then the end-to-end tests against a separate `tunda_test` database in
the same MySQL container. The end-to-end tests drop that database's tables and run every
migration first, and refuse to run against a database whose name doesn't end in `_test`.

- **Unit tests** (`src/**/test/*.spec.ts`): each sale strategy, the strategy factory, the sale
  service (publishes `SaleCompleted` only for completed sales), the bulk-procurement coordinator,
  the spreadsheet reader (real `.xlsx` and `.csv` files built in memory), finding or creating a
  stock item, receiving stock (and publishing `ProcurementCompleted`), the ledger and that it hears its events through the bus, the event
  bus and `@Subscribe()` wiring, both user-creation strategies, phone numbers, password hashing,
  sign-up, sign-in and choosing an account, accounts and their users, shops and their users,
  `AuthGuard`, `AccountGuard`, `ShopGuard`, the database and integration error filters, and the
  success envelope.
- **End-to-end tests** ([`test/app.e2e-spec.ts`](test/app.e2e-spec.ts)): the whole app over HTTP
  on real MySQL. They cover signing up and in, choosing an account, a user in two accounts, a
  taken phone number (409), owners and members, importing a delivery from `.csv` and `.xlsx`
  uploads, rollbacks, `ProcurementCompleted` once per row after an import commits and never
  after one rolls back, two concurrent sales of the last unit (one wins, one gets 409), the ledger hearing about committed sales only, and nobody reaching a
  shop outside their account or that they don't work in.

### Without Docker for the app

With Node 22 and pnpm, keep MySQL in Docker and run the rest on your machine (stop the `api`
container first if it's running, since it uses port 3000):

```bash
docker compose stop api
docker compose up -d mysql
pnpm install
pnpm start:dev     # the API on :3000, against localhost:3308
pnpm test          # unit tests
pnpm test:e2e      # end-to-end tests (creates tunda_test)
```

---

## Transactions

Transactions use [`typeorm-transactional`](https://github.com/Aliheym/typeorm-transactional).
A service method marked `@Transactional()` runs in one transaction, and every repository it calls,
however deep, joins that transaction without being passed a transaction object.

- `main.ts` calls `initializeTransactionalContext()` before Nest starts.
- `app.module.ts` registers the data source with `addTransactionalDataSource`.
- `BulkProcurementService.import` is `@Transactional()` and calls
  `ProcurementService.receive`, which is also `@Transactional()`. The inner one joins the outer
  transaction, so one bad row rolls back the whole import.
- Creating a user (`UserCreationStrategy.create`) saves the user and their place in an account,
  and for a sign-up the account itself, in one transaction. `ShopService.addUser` wraps that and
  the user's place in the shop in one more, so a failure leaves no half-added user.
- `ShopService.open` creates the shop and puts its opener in it in one transaction.
- `EventBus.publishAfterCommit` hooks `runOnTransactionComplete` to publish an event only once
  the outermost transaction has committed, and to drop it on a rollback.

## Migrations

Migrations are generated from the models and run automatically when the API starts.

After changing a model in `src/model/`, with MySQL running:

```bash
pnpm migration:generate src/migrations/DescribeTheChange
pnpm migration:run
pnpm migration:revert   # check that down() works
pnpm migration:run
pnpm typeorm schema:log # "Your schema is up to date" means no drift
```

Read the generated SQL before running it. TypeORM's MySQL driver has a quirk: when it adds a
unique column to an existing table, it adds its own auto-named unique index as well as the one
the model names, and the next `schema:log` then wants to drop the extra one.
`AddAccountsAndUserPhones` hit this, and its two `IDX_…` lines were deleted before it was run.

## What this demo leaves out

- **Most of real auth**: refresh tokens, phone verification, password reset, changing roles, and
  removing people. A role in the token stays until the token expires.
- **Adding an existing user to another account.** Adding someone to a shop always creates a new
  user, so a phone number that's already registered is refused (409). A user gets into more than
  one account by opening one.
- **Reliable event delivery.** Events are in-process and not stored. If the process crashes
  between a sale committing and the ledger writing, that ledger entry is lost. (A graceful
  shutdown waits for it.)
- **Most of an ERP**: customers, payments against credit sales, returns, reports, and so on.
