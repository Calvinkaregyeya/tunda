import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SaleModel, SaleStockItemModel } from '../../../../../../../model';
import { round2 } from '../../../../../../money';

// Saves the lines of a sale.
@Injectable()
export class SaleStockItemRepository {
  constructor(
    @InjectRepository(SaleStockItemModel)
    private readonly model: Repository<SaleStockItemModel>,
  ) {}

  create(
    sale: SaleModel,
    stockItemId: string,
    quantity: number,
    price: number,
  ): Promise<SaleStockItemModel> {
    return this.model.save(
      this.model.create({
        saleId: sale.id,
        stockItemId,
        quantity,
        price,
        lineTotal: round2(quantity * price),
      }),
    );
  }
}
