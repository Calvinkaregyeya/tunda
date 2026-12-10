import { ShopModel } from './shop.model';


// Every TypeORM entity in the app. Entities live in model/, at their own
// level, so the domain and web layers can both use them.
export const models = [ShopModel];

export { ShopModel };
