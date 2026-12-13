import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShopRepository } from '../../../../domain/account/user/shop/core/shop.repo';
import { ShopService } from '../../../../domain/account/user/shop/core/shop.service';
import { UserShopRepository } from '../../../../domain/account/user/shop/core/user-shop.repo';
import { ShopModel, UserShopModel } from '../../../../model';
import { AccountModule } from '../../account.module';
import { UserModule } from '../user.module';
import { ShopController } from './shop.controller';
import { ShopGuard } from './shop.guard';

// The shop depends on its ancestors, the account and the user; neither knows
// about shops. Every module under the shop (stock, ledger, expenses) imports
// this one for ShopGuard, so it also exports what ShopGuard needs: the shop
// repository, and AccountModule for AccountGuard.
@Module({
  imports: [TypeOrmModule.forFeature([ShopModel, UserShopModel]), AccountModule, UserModule],
  controllers: [ShopController],
  providers: [ShopRepository, UserShopRepository, ShopService, ShopGuard],
  exports: [ShopRepository, ShopService, ShopGuard, AccountModule],
})
export class ShopModule {}
