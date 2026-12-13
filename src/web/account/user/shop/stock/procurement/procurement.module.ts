import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProcurementRepository } from '../../../../../../domain/account/user/shop/stock/procurement/core/procurement.repo';
import { ProcurementService } from '../../../../../../domain/account/user/shop/stock/procurement/core/procurement.service';
import { ProcurementModel } from '../../../../../../model';
import { ShopModule } from '../../shop.module';
import { StockModule } from '../stock.module';
import { ProcurementController } from './procurement.controller';

// Procurement depends on stock. Stock does not import procurement.
@Module({
  imports: [TypeOrmModule.forFeature([ProcurementModel]), ShopModule, StockModule],
  controllers: [ProcurementController],
  providers: [ProcurementRepository, ProcurementService],
  exports: [ProcurementService],
})
export class ProcurementModule {}
