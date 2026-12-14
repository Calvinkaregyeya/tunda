import { Module } from '@nestjs/common';
import { BulkProcurementService } from '../../../../../../../domain/account/user/shop/stock/procurement/bulk-procurement/core/bulk-procurement.service';
import { SpreadsheetModule } from '../../../../../../../integrations/spreadsheet';
import { ProcurementModule } from '../procurement.module';
import { ShopModule } from '../../../shop.module';
import { StockModule } from '../../stock.module';
import { BulkProcurementController } from './bulk-procurement.controller';

// The coordinator module: it imports stock, procurement and the spreadsheet
// reader, and nothing imports it.
@Module({
  imports: [ShopModule, StockModule, ProcurementModule, SpreadsheetModule],
  controllers: [BulkProcurementController],
  providers: [BulkProcurementService],
})
export class BulkProcurementModule {}
