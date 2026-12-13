import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import { ProcurementModel } from '../../../../../../../../model';
import { StockItemRepository } from '../../../core/stock.repo';
import { StockService } from '../../../core/stock.service';
import { ProcurementService } from '../../core/procurement.service';
import { BulkProcurementRowError } from './bulk-procurement.errors';

export interface BulkProcurementRow {
  sku: string;
  // Only needed when the SKU is new to the shop.
  name?: string;
  sellingPrice?: number;
  quantity: number;
  unitCost: number;
}

export interface BulkProcurementResult {
  createdItems: number;
  procurements: ProcurementModel[];
}

// A coordinator. Importing a supplier's delivery list is not stock's job or
// procurement's job on its own: it creates stock items AND records procurements.
// So it sits above both, uses both, and neither of them knows it exists.
//
// The coordinator only decides the order of the steps. The rules stay in the
// modules: stock still rejects duplicate SKUs, procurement still updates stock.
@Injectable()
export class BulkProcurementService {
  constructor(
    private readonly stockService: StockService,
    private readonly stockItemRepository: StockItemRepository,
    private readonly procurementService: ProcurementService,
  ) {}

  // All rows or none: if any row fails, every item and procurement created by
  // the earlier rows is rolled back.
  @Transactional()
  async import(
    shopId: string,
    rows: BulkProcurementRow[],
    supplier?: string,
  ): Promise<BulkProcurementResult> {
    let createdItems = 0;
    const procurements: ProcurementModel[] = [];

    for (const [index, row] of rows.entries()) {
      let item = await this.stockItemRepository.findBySku(row.sku, shopId);
      if (!item) {
        if (!row.name || row.sellingPrice === undefined) {
          throw new BulkProcurementRowError(
            index + 1,
            `SKU ${row.sku} is new, so it needs a name and a sellingPrice`,
          );
        }
        item = await this.stockService.create({
          shopId,
          sku: row.sku,
          name: row.name,
          sellingPrice: row.sellingPrice,
        });
        createdItems++;
      }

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
