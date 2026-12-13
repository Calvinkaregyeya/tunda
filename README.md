# Tunda

A small, runnable retail API that goes with a blog post about **which module may depend on
which**. It is a cut-down version of a production retail ERP, keeping only the parts the post
talks about: shops, stock, procurement, sales, a ledger and expenses.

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
    sale[sale] -->|reduces stock| stock[stock]
    procurement[procurement] -->|increases stock| stock
    bulk["bulk-procurement<br/>(coordinator)"] --> stock
    bulk --> procurement
    sale -. SaleCompleted .-> events[("src/events")]
    expenses[expenses] -. ExpenseRecorded .-> events
    ledger[ledger] -. listens .-> events
```

Solid arrows are imports. Dotted arrows go through `src/events/`, so the modules at either end
never import each other. Every module also depends on `shop`, which is left off the diagram.

### 1. One-way dependencies: sale → stock

A sale reduces stock, so `sale` depends on `stock`. `stock` never imports anything from `sale`:
a stock item has no relation to sales, and the stock module would still make sense if sales were
deleted.

When a question starts from a stock item but is about sales, like *"which sales included this
item?"*, the answer is a list of sales, so the sale module serves it:

```
GET /api/stock-items/:stockItemId/sales   → src/web/shop/submodules/stock/sale/stock-item-sales.controller.ts
```

Creating a sale runs in one transaction
([`sale.service.ts`](src/domain/shop/submodules/stock/sale/sale.service.ts)):

1. create the sale,
2. reduce the stock of each item (atomically, `quantity >= requested`, so two sales can't both
   take the last unit),
3. create a line for each item at today's selling price,
4. set the total to the sum of the lines.

If any item is short, the whole sale rolls back, including the stock already taken for earlier
items.

The three kinds of sale share all of these steps, so they are one abstract strategy
([`sale-creation.strategy.ts`](src/domain/shop/submodules/stock/sale/strategies/sale-creation.strategy.ts))
with three small subclasses. A factory picks one from the request's `type`:

| type        | reduces stock | amount paid | publishes `SaleCompleted` |
| ----------- | ------------- | ----------- | ------------------------- |
| `paid`      | yes           | the total   | yes                       |
| `credit`    | yes           | 0           | yes                       |
| `quotation` | no            | 0           | no                        |

### 2. A coordinator: bulk-procurement

Importing a supplier's delivery list creates any stock items that don't exist yet **and** records
a procurement for every row. That needs both `stock` and `procurement`, and neither of them
should know about the other's half of the job.

So [`BulkProcurementService`](src/domain/shop/submodules/stock/procurement/bulk-procurement/bulk-procurement.service.ts)
sits above both. It decides the order of the steps; the rules stay in the modules it calls (stock
still rejects a duplicate SKU, procurement still adds the stock). Nothing imports the coordinator.
The whole import is one transaction: if row 7 is bad, rows 1–6 are undone too.

### 3. Events: sale → ledger

When a sale completes, the ledger records the money. The sale doesn't need to wait for that, and
it shouldn't know the ledger exists. So `SaleService` publishes a `SaleCompletedEvent` and the
[ledger listener](src/domain/shop/submodules/ledger/ledger.listener.ts) handles it.

- **Events live in [`src/events/`](src/events), outside `domain/`.** The publisher and the
  listener share only the event class, never each other's modules.
- **Events are published after the transaction commits** (`runOnTransactionCommit`), so the
  ledger never hears about a sale that was rolled back.
- **The ledger is idempotent**: `(source, sourceId)` is unique, so the same event recorded twice
  makes one entry.
- **A listener failure doesn't undo the sale**: by then the sale has committed. The listener logs
  the error. A production system would make delivery reliable, for example with an outbox table;
  this demo uses in-process events and keeps it simple.

Expenses work the same way: `ExpenseRecordedEvent` → the ledger records money out.

---

## Folder layout

```
src/
├── main.ts                      # starts the transactional context, then Nest
├── app.module.ts
├── config/                      # database options, the TypeORM CLI data source
├── migrations/                  # generated from the models, one per module
├── model/                       # TypeORM entities (*.model.ts)
├── events/                      # event classes, shared by publishers and listeners
├── domain/                      # the business rules: services, repositories, errors
│   ├── domain.error.ts          # NotFound / Conflict / Invalid base errors
│   └── shop/
│       ├── shop.service.ts
│       └── submodules/
│           ├── stock/
│           │   ├── stock.service.ts
│           │   ├── stock.repo.ts
│           │   ├── procurement/
│           │   │   ├── procurement.service.ts
│           │   │   └── bulk-procurement/        # the coordinator
│           │   └── sale/
│           │       ├── sale.service.ts
│           │       ├── strategies/              # paid, credit, quotation
│           │       └── factories/
│           ├── ledger/                          # listens for events
│           └── expenses/
└── web/                         # HTTP: controllers, DTOs, Nest modules, in the same tree as domain/
    ├── domain-error.filter.ts   # NotFound → 404, Conflict → 409, Invalid → 422
    ├── health/
    └── shop/
        ├── shop.module.ts
        ├── shop.guard.ts        # the x-shop guard
        └── submodules/
            ├── stock/
            │   ├── stock.module.ts
            │   ├── procurement/
            │   │   └── bulk-procurement/
            │   └── sale/
            ├── ledger/
            └── expenses/
```

**The tree is the dependency rule: a module may depend only on its ancestors, never on its
children or its siblings.** Sale sits under stock because it depends on stock; stock
can't see sale. Bulk-procurement sits under procurement, and both things it uses (procurement and
stock) are above it. The one way across the tree is `src/events/`.

`web/` repeats the same tree, so each Nest module imports only the modules above it. A module
importing one of its children would be a cycle waiting to happen.

`domain/` knows nothing about HTTP. Its services throw domain errors, and
[`domain-error.filter.ts`](src/web/domain-error.filter.ts) turns them into status codes.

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
| Swagger UI  | <http://localhost:3000/docs>                                   |
| Health      | <http://localhost:3000/api/health>                             |
| MySQL       | `localhost:3308`, user `root`, password `tunda`, database `tunda` |

To change a port or the password, copy `.env.example` to `.env` and edit it.

Stop it with `docker compose down`, or `docker compose down -v` to delete the data too.

### Try it

Every route except `/shops` and `/health` needs an **`x-shop`** header with the shop's id. These
commands use [`jq`](https://jqlang.org) to keep the ids.

```bash
API=http://localhost:3000/api

# Open a shop
SHOP=$(curl -s -X POST $API/shops -H 'content-type: application/json' \
  -d '{"name":"Corner shop"}' | jq -r .id)

# Import a delivery: creates both items and records three procurements (the coordinator)
curl -s -X POST $API/bulk-procurements -H "x-shop: $SHOP" -H 'content-type: application/json' -d '{
  "supplier": "Kampala Wholesalers",
  "items": [
    { "sku": "RICE-5KG",  "name": "Rice 5kg",  "sellingPrice": 28000, "quantity": 20, "unitCost": 24000 },
    { "sku": "SUGAR-1KG", "name": "Sugar 1kg", "sellingPrice": 4500,  "quantity": 2,  "unitCost": 3800 },
    { "sku": "RICE-5KG",  "quantity": 5, "unitCost": 23500 }
  ]
}' | jq '{createdItems, procurements: (.procurements | length)}'

RICE=$(curl -s $API/stock-items -H "x-shop: $SHOP" | jq -r '.[] | select(.sku=="RICE-5KG") | .id')
SUGAR=$(curl -s $API/stock-items -H "x-shop: $SHOP" | jq -r '.[] | select(.sku=="SUGAR-1KG") | .id')

# Sell 2 rice and 1 sugar: stock goes down, total = sum of lines
curl -s -X POST $API/sales -H "x-shop: $SHOP" -H 'content-type: application/json' \
  -d "{\"type\":\"paid\",\"items\":[{\"stockItemId\":\"$RICE\",\"quantity\":2},{\"stockItemId\":\"$SUGAR\",\"quantity\":1}]}" \
  | jq '{type, total, amountPaid}'

# Try to sell 1 rice and 5 sugar: only 1 sugar is left, so the whole sale is refused (409)
# and the rice is not taken either
curl -s -X POST $API/sales -H "x-shop: $SHOP" -H 'content-type: application/json' \
  -d "{\"type\":\"paid\",\"items\":[{\"stockItemId\":\"$RICE\",\"quantity\":1},{\"stockItemId\":\"$SUGAR\",\"quantity\":5}]}" | jq
curl -s $API/stock-items -H "x-shop: $SHOP" | jq 'map({sku, quantity})'

# A quotation is priced but takes nothing off the shelf
curl -s -X POST $API/sales -H "x-shop: $SHOP" -H 'content-type: application/json' \
  -d "{\"type\":\"quotation\",\"items\":[{\"stockItemId\":\"$RICE\",\"quantity\":10}]}" | jq '{type, total}'

# Every sale that included rice (served by the sale module, not stock)
curl -s $API/stock-items/$RICE/sales -H "x-shop: $SHOP" | jq 'map({type, total})'

# Record an expense
curl -s -X POST $API/expenses -H "x-shop: $SHOP" -H 'content-type: application/json' \
  -d '{"description":"Boda boda delivery","amount":5000}' | jq '{description, amount}'

# The ledger heard about the paid sale and the expense through events, not the quotation
curl -s $API/ledger -H "x-shop: $SHOP" | jq '{balance, entries: (.entries | map({source, amount, description}))}'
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
  and the ledger listener.
- **End-to-end tests** ([`test/app.e2e-spec.ts`](test/app.e2e-spec.ts)): the whole app over HTTP
  on real MySQL. They cover rollbacks, two concurrent sales of the last unit (one wins, one gets
  409), the ledger hearing about committed sales only, and one shop being unable to reach
  another shop's stock.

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
- `runOnTransactionCommit` delays publishing an event until the commit has happened.

## Migrations

Migrations are generated from the models and run automatically when the API starts.

After changing a model in `src/model/`, with MySQL running:

```bash
pnpm migration:generate src/migrations/DescribeTheChange
pnpm migration:run
pnpm migration:revert   # check that down() works
pnpm migration:run
```

## What this demo leaves out

- **Authentication.** The `x-shop` header says which shop a request is for, and the guard checks
  that the shop exists. There are no users and no tokens. Don't deploy it as it is.
- **Reliable event delivery.** Events are in-process. If the process stops between a sale
  committing and the ledger writing, that ledger entry is lost.
- **Most of an ERP**: customers, payments against credit sales, returns, reports, and so on.
