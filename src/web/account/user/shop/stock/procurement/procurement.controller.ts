import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ProcurementService } from '../../../../../../domain/account/user/shop/stock/procurement/core/procurement.service';
import { ShopId } from '../../shop-id.decorator';
import { ShopGuard } from '../../shop.guard';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { ResponseMessage } from '../../../../../response-message.decorator';

@ApiTags('procurement')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('procurements')
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  // Stock only comes in through a procurement.
  @Post()
  @ResponseMessage('Stock received')
  receive(@Body() dto: ReceiveStockDto, @ShopId() shopId: string) {
    return this.procurementService.receive(shopId, dto);
  }

  @Get()
  list(@ShopId() shopId: string) {
    return this.procurementService.list(shopId);
  }
}
