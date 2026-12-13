import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProcurementModel } from '../../../../../../../model';

export interface NewProcurement {
  shopId: string;
  stockItemId: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  supplier: string | null;
}

@Injectable()
export class ProcurementRepository {
  constructor(
    @InjectRepository(ProcurementModel)
    private readonly model: Repository<ProcurementModel>,
  ) {}

  create(procurement: NewProcurement): Promise<ProcurementModel> {
    return this.model.save(this.model.create(procurement));
  }

  findAll(shopId: string): Promise<ProcurementModel[]> {
    return this.model.find({ where: { shopId }, order: { createdAt: 'DESC' } });
  }
}
