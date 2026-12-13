import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { StockService } from '../../../../../domain/account/user/shop/stock/core/stock.service';
import { ShopId } from '../shop-id.decorator';
import { ShopGuard } from '../shop.guard';
import { CreateStockItemDto } from './dto/create-stock-item.dto';
import { ResponseMessage } from '../../../../response-message.decorator';

@ApiTags('stock')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('stock-items')
export class StockController {
  constructor(private readonly stockService: StockService) {}

  // Creates the item with no stock. Stock comes in through a procurement.
  @Post()
  @ResponseMessage('Stock item created')
  create(@Body() dto: CreateStockItemDto, @ShopId() shopId: string) {
    return this.stockService.create({ ...dto, shopId });
  }

  @Get()
  list(@ShopId() shopId: string) {
    return this.stockService.list(shopId);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string, @ShopId() shopId: string) {
    return this.stockService.get(id, shopId);
  }
}
