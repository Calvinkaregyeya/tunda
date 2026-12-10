import { ProcurementModel } from './procurement.model';
import { ShopModel } from './shop.model';
import { StockItemModel } from './stock-item.model';

// Every TypeORM entity in the app. Entities live in model/, at their own
// level, so the domain and web layers can both use them.
export const models = [ShopModel, StockItemModel, ProcurementModel];

export { ProcurementModel, ShopModel, StockItemModel };
