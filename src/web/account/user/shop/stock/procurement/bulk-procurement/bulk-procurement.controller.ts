import {
  Body,
  Controller,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { BulkProcurementService } from '../../../../../../../domain/account/user/shop/stock/procurement/bulk-procurement/core/bulk-procurement.service';
import { ResponseMessage } from '../../../../../../response-message.decorator';
import { ShopId } from '../../../shop-id.decorator';
import { ShopGuard } from '../../../shop.guard';
import { BulkProcurementDto } from './dto/bulk-procurement.dto';

// A delivery file of 1 MB is thousands of rows, far more than the import takes.
const MAX_FILE_BYTES = 1024 * 1024;

@ApiTags('procurement')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('bulk-procurements')
export class BulkProcurementController {
  constructor(private readonly bulkProcurementService: BulkProcurementService) {}

  // Import a whole delivery from a spreadsheet: new SKUs become stock items, and
  // every row is recorded as a procurement. All rows succeed or none do.
  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description:
            'A .xlsx or .csv file. Row 1 holds the headers: sku, name, sellingPrice, quantity, unitCost. ' +
            'name and sellingPrice are only needed for SKUs new to the shop.',
        },
        supplier: { type: 'string', example: 'Kampala Wholesalers' },
      },
    },
  })
  // Kept in memory, never written to disk. A bigger file is refused with 413.
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES, files: 1 } }))
  @ResponseMessage('Delivery imported')
  import(
    @UploadedFile(new ParseFilePipe({ fileIsRequired: true })) file: Express.Multer.File,
    @Body() dto: BulkProcurementDto,
    @ShopId() shopId: string,
  ) {
    return this.bulkProcurementService.import(shopId, file, dto.supplier);
  }
}
