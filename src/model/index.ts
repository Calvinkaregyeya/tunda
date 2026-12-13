import { AccountModel } from './account.model';
import { ExpenseModel } from './expense.model';
import { LedgerEntryModel } from './ledger-entry.model';
import { ProcurementModel } from './procurement.model';
import { SaleStockItemModel } from './sale-stock-item.model';
import { SaleModel } from './sale.model';
import { ShopModel } from './shop.model';
import { StockItemModel } from './stock-item.model';
import { UserAccountModel } from './user-account.model';
import { UserShopModel } from './user-shop.model';
import { UserModel } from './user.model';

// Every TypeORM entity in the app. Entities live in model/, at their own
// level, so the domain and web layers can both use them.
export const models = [
  AccountModel,
  UserModel,
  UserAccountModel,
  ShopModel,
  UserShopModel,
  StockItemModel,
  ProcurementModel,
  SaleModel,
  SaleStockItemModel,
  LedgerEntryModel,
  ExpenseModel,
];

export { LEDGER_SOURCES } from './ledger-entry.model';
export type { LedgerSource } from './ledger-entry.model';
export { SALE_TYPES } from './sale.model';
export type { SaleType } from './sale.model';
export { ACCOUNT_ROLES } from './user-account.model';
export type { AccountRole } from './user-account.model';
export {
  AccountModel,
  ExpenseModel,
  LedgerEntryModel,
  ProcurementModel,
  SaleModel,
  SaleStockItemModel,
  ShopModel,
  StockItemModel,
  UserAccountModel,
  UserModel,
  UserShopModel,
};
