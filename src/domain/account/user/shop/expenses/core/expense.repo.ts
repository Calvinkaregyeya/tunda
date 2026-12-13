import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExpenseModel } from '../../../../../../model';

@Injectable()
export class ExpenseRepository {
  constructor(
    @InjectRepository(ExpenseModel) private readonly model: Repository<ExpenseModel>,
  ) {}

  create(shopId: string, description: string, amount: number): Promise<ExpenseModel> {
    return this.model.save(this.model.create({ shopId, description, amount }));
  }

  findAll(shopId: string): Promise<ExpenseModel[]> {
    return this.model.find({ where: { shopId }, order: { createdAt: 'DESC' } });
  }
}
