import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { SaleService } from '../../../../../../domain/account/user/shop/stock/sale/core/sale.service';
import { ShopId } from '../../shop-id.decorator';
import { ShopGuard } from '../../shop.guard';

// The URL starts with the stock item, but it returns sales, so it lives in the
// sale module. Stock still knows nothing about sales.
@ApiTags('sales')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('stock-items/:stockItemId/sales')
export class StockItemSalesController {
  constructor(private readonly saleService: SaleService) {}

  @Get()
  list(
    @Param('stockItemId', ParseUUIDPipe) stockItemId: string,
    @ShopId() shopId: string,
  ) {
    return this.saleService.findByStockItem(stockItemId, shopId);
  }
}
