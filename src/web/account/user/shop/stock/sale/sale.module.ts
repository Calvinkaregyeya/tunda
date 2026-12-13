import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SaleStrategyFactory } from '../../../../../../domain/account/user/shop/stock/sale/core/factories/sale-strategy.factory';
import { SaleStockItemRepository } from '../../../../../../domain/account/user/shop/stock/sale/core/sale-stock-item.repo';
import { SaleRepository } from '../../../../../../domain/account/user/shop/stock/sale/core/sale.repo';
import { SaleService } from '../../../../../../domain/account/user/shop/stock/sale/core/sale.service';
import { CreditSaleStrategy } from '../../../../../../domain/account/user/shop/stock/sale/core/strategies/credit-sale.strategy';
import { PaidSaleStrategy } from '../../../../../../domain/account/user/shop/stock/sale/core/strategies/paid-sale.strategy';
import { QuotationSaleStrategy } from '../../../../../../domain/account/user/shop/stock/sale/core/strategies/quotation-sale.strategy';
import { SaleModel, SaleStockItemModel } from '../../../../../../model';
import { ShopModule } from '../../shop.module';
import { StockModule } from '../stock.module';
import { SaleController } from './sale.controller';
import { StockItemSalesController } from './stock-item-sales.controller';

// Wires the sale controllers to the sale service. Sale imports stock; stock
// does not import sale.
@Module({
  imports: [
    TypeOrmModule.forFeature([SaleModel, SaleStockItemModel]),
    ShopModule,
    StockModule,
  ],
  controllers: [SaleController, StockItemSalesController],
  providers: [
    SaleRepository,
    SaleStockItemRepository,
    SaleService,
    SaleStrategyFactory,
    PaidSaleStrategy,
    CreditSaleStrategy,
    QuotationSaleStrategy,
  ],
})
export class SaleModule {}
