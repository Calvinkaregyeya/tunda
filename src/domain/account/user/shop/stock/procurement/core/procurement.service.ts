import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import { EventBus, ProcurementCompletedEvent } from '../../../../../../../events';
import { ProcurementModel } from '../../../../../../../model';
import { round2 } from '../../../../../../money';
import { StockItemNotFoundError } from '../../core/stock.errors';
import { StockItemRepository } from '../../core/stock.repo';
import { InvalidProcurementError } from './procurement.errors';
import { ProcurementRepository } from './procurement.repo';

export interface ReceiveStock {
  stockItemId: string;
  quantity: number;
  unitCost: number;
  supplier?: string | null;
}

// Procurement depends on stock (it needs stock items to restock); stock knows
// nothing about procurement.
@Injectable()
export class ProcurementService {
  constructor(
    private readonly procurementRepository: ProcurementRepository,
    private readonly stockItemRepository: StockItemRepository,
    private readonly events: EventBus,
  ) {}

  // Records the procurement and adds the quantity to the stock item, in one
  // transaction. Called from inside another @Transactional() method (like the
  // bulk import), it joins that transaction instead of opening its own, and its
  // event waits for that transaction to commit.
  @Transactional()
  async receive(shopId: string, input: ReceiveStock): Promise<ProcurementModel> {
    if (!(input.quantity > 0)) {
      throw new InvalidProcurementError(`Quantity must be above 0, not ${input.quantity}`);
    }
    if (!(input.unitCost >= 0)) {
      throw new InvalidProcurementError(`Unit cost can't be negative: ${input.unitCost}`);
    }

    const item = await this.stockItemRepository.findById(input.stockItemId, shopId);
    if (!item) throw new StockItemNotFoundError(input.stockItemId);

    const procurement = await this.procurementRepository.create({
      shopId,
      stockItemId: item.id,
      quantity: input.quantity,
      unitCost: input.unitCost,
      totalCost: round2(input.quantity * input.unitCost),
      supplier: input.supplier ?? null,
    });
    await this.stockItemRepository.increase(item.id, input.quantity, shopId);
    // Only once the outermost transaction commits: if a later row of a bulk
    // import fails, every row is rolled back and none of their events go out.
    this.events.publishAfterCommit(
      new ProcurementCompletedEvent(
        shopId,
        procurement.id,
        item.id,
        procurement.quantity,
        procurement.totalCost,
      ),
    );
    return procurement;
  }

  list(shopId: string): Promise<ProcurementModel[]> {
    return this.procurementRepository.findAll(shopId);
  }
}
