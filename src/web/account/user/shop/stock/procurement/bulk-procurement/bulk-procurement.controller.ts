import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { BulkProcurementService } from '../../../../../../../domain/account/user/shop/stock/procurement/bulk-procurement/core/bulk-procurement.service';
import { ShopId } from '../../../shop-id.decorator';
import { ShopGuard } from '../../../shop.guard';
import { BulkProcurementDto } from './dto/bulk-procurement.dto';
import { ResponseMessage } from '../../../../../../response-message.decorator';

@ApiTags('procurement')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('bulk-procurements')
export class BulkProcurementController {
  constructor(private readonly bulkProcurementService: BulkProcurementService) {}

  // Import a whole delivery: new SKUs become stock items, and every row is
  // recorded as a procurement. All rows succeed or none do.
  @Post()
  @ResponseMessage('Delivery imported')
  import(@Body() dto: BulkProcurementDto, @ShopId() shopId: string) {
    return this.bulkProcurementService.import(shopId, dto.items, dto.supplier);
  }
}
