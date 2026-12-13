import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SaleModel, SaleType } from '../../../../../../../model';

@Injectable()
export class SaleRepository {
  constructor(
    @InjectRepository(SaleModel) private readonly model: Repository<SaleModel>,
  ) {}

  create(shopId: string, type: SaleType): Promise<SaleModel> {
    return this.model.save(
      this.model.create({ shopId, type, total: 0, amountPaid: 0 }),
    );
  }

  save(sale: SaleModel): Promise<SaleModel> {
    return this.model.save(sale);
  }

  findById(id: string, shopId: string): Promise<SaleModel | null> {
    return this.model.findOne({
      where: { id, shopId },
      relations: { lines: true },
    });
  }

  findAll(shopId: string): Promise<SaleModel[]> {
    return this.model.find({
      where: { shopId },
      relations: { lines: true },
      order: { createdAt: 'DESC' },
    });
  }

  // GET /stock-items/:id/sales lives here, in sale, not in stock: it returns
  // sales, so it is a question about sales, filtered by stock item.
  findByStockItem(stockItemId: string, shopId: string): Promise<SaleModel[]> {
    return this.model
      .createQueryBuilder('sale')
      .innerJoin('sale.lines', 'match', 'match.stockItemId = :stockItemId', {
        stockItemId,
      })
      .leftJoinAndSelect('sale.lines', 'line')
      .where('sale.shopId = :shopId', { shopId })
      .orderBy('sale.createdAt', 'DESC')
      .getMany();
  }
}
