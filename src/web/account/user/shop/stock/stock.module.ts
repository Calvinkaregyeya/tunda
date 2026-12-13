import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StockItemRepository } from '../../../../../domain/account/user/shop/stock/core/stock.repo';
import { StockService } from '../../../../../domain/account/user/shop/stock/core/stock.service';
import { StockItemModel } from '../../../../../model';
import { ShopModule } from '../shop.module';
import { StockController } from './stock.controller';

// Stock depends on the shop. It exports its repository so sale and procurement
// can use it; it imports neither of them.
@Module({
  imports: [TypeOrmModule.forFeature([StockItemModel]), ShopModule],
  controllers: [StockController],
  providers: [StockItemRepository, StockService],
  exports: [StockItemRepository, StockService],
})
export class StockModule {}
