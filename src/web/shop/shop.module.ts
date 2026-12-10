import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShopRepository } from '../../domain/shop/shop.repo';
import { ShopService } from '../../domain/shop/shop.service';
import { ShopModel } from '../../model';
import { ShopController } from './shop.controller';
import { ShopGuard } from './shop.guard';

// Everything else imports this module: every submodule depends on the shop.
@Module({
  imports: [TypeOrmModule.forFeature([ShopModel])],
  controllers: [ShopController],
  providers: [ShopRepository, ShopService, ShopGuard],
  exports: [ShopRepository, ShopService, ShopGuard],
})
export class ShopModule {}
