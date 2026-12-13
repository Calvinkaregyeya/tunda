import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ProcurementService } from '../../../../../domain/shop/submodules/stock/procurement/procurement.service';
import { ShopId } from '../../../shop-id.decorator';
import { ShopGuard } from '../../../shop.guard';
import { ReceiveStockDto } from './dto/receive-stock.dto';

@ApiTags('procurement')
@ApiSecurity('x-shop')
@UseGuards(ShopGuard)
@Controller('procurements')
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  // Stock only comes in through a procurement.
  @Post()
  receive(@Body() dto: ReceiveStockDto, @ShopId() shopId: string) {
    return this.procurementService.receive(shopId, dto);
  }

  @Get()
  list(@ShopId() shopId: string) {
    return this.procurementService.list(shopId);
  }
}
