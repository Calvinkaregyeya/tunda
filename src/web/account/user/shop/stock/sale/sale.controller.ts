import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { SaleService } from '../../../../../../domain/account/user/shop/stock/sale/core/sale.service';
import { ShopId } from '../../shop-id.decorator';
import { ShopGuard } from '../../shop.guard';
import { CreateSaleDto } from './dto/create-sale.dto';
import { ResponseMessage } from '../../../../../response-message.decorator';

@ApiTags('sales')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('sales')
export class SaleController {
  constructor(private readonly saleService: SaleService) {}

  @Post()
  @ResponseMessage('Sale created')
  create(@Body() dto: CreateSaleDto, @ShopId() shopId: string) {
    return this.saleService.create(shopId, dto);
  }

  @Get()
  list(@ShopId() shopId: string) {
    return this.saleService.list(shopId);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string, @ShopId() shopId: string) {
    return this.saleService.get(id, shopId);
  }
}
