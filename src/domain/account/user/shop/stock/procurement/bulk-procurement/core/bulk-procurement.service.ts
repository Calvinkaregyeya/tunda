import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import {
  SpreadsheetFile,
  SpreadsheetReader,
} from '../../../../../../../../integrations/spreadsheet';
import { ProcurementModel } from '../../../../../../../../model';
import { StockService } from '../../../core/stock.service';
import { ProcurementService } from '../../core/procurement.service';

// The columns of a delivery spreadsheet, one row per line of the delivery.
// name and sellingPrice are only needed for SKUs new to the shop.
export const DELIVERY_COLUMNS = {
  sku: { type: 'text', required: true },
  name: { type: 'text' },
  sellingPrice: { type: 'number' },
  quantity: { type: 'number', required: true },
  unitCost: { type: 'number', required: true },
} as const;

export interface BulkProcurementResult {
  createdItems: number;
  procurements: ProcurementModel[];
}

// A coordinator. Importing a supplier's delivery list is not stock's job or
// procurement's job on its own: it creates stock items AND records procurements.
// So it sits above both, uses both, and neither of them knows it exists.
//
// It only calls services and decides the order of the steps. The rules stay
// where they belong: the reader knows about files, stock decides when an SKU
// needs creating, and procurement adds the stock.
@Injectable()
export class BulkProcurementService {
  constructor(
    private readonly spreadsheetReader: SpreadsheetReader,
    private readonly stockService: StockService,
    private readonly procurementService: ProcurementService,
  ) {}

  // All rows or none: if any row fails, every item and procurement created by
  // the earlier rows is rolled back.
  @Transactional()
  async import(
    shopId: string,
    file: SpreadsheetFile,
    supplier?: string,
  ): Promise<BulkProcurementResult> {
    // 1. Read the rows. A file the reader can't use fails here, before any row.
    const rows = await this.spreadsheetReader.read(file, DELIVERY_COLUMNS);

    let createdItems = 0;
    const procurements: ProcurementModel[] = [];
    for (const row of rows) {
      // 2. Find the SKU, or create it: an SKU already in stock comes back as it is.
      const { item, created } = await this.stockService.findOrCreate({
        shopId,
        sku: row.sku,
        name: row.name,
        sellingPrice: row.sellingPrice,
      });
      if (created) createdItems++;

      // 3. Receive the stock. receive() is @Transactional() too, so it joins
      // the import's transaction.
      procurements.push(
        await this.procurementService.receive(shopId, {
          stockItemId: item.id,
          quantity: row.quantity,
          unitCost: row.unitCost,
          supplier,
        }),
      );
    }

    return { createdItems, procurements };
  }
}
