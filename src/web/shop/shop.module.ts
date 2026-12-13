import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShopRepository } from '../../domain/shop/shop.repo';
import { ShopService } from '../../domain/shop/shop.service';
import { UserShopRepository } from '../../domain/shop/user-shop.repo';
import { ShopModel, UserShopModel } from '../../model';
import { AuthModule } from '../auth/auth.module';
import { ShopController } from './shop.controller';
import { ShopGuard } from './shop.guard';

// Users come before shops: the shop imports AuthModule (for UserRepository),
// and AuthModule imports nothing of Tunda's. Every shop submodule imports this
// module, for ShopGuard.
@Module({
  imports: [TypeOrmModule.forFeature([ShopModel, UserShopModel]), AuthModule],
  controllers: [ShopController],
  providers: [ShopRepository, UserShopRepository, ShopService, ShopGuard],
  exports: [UserShopRepository, ShopService, ShopGuard],
})
export class ShopModule {}
