import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LedgerEntryModel, LedgerSource } from '../../../../../../model';

export interface NewLedgerEntry {
  shopId: string;
  source: LedgerSource;
  sourceId: string;
  amount: number;
  description: string;
}

@Injectable()
export class LedgerRepository {
  constructor(
    @InjectRepository(LedgerEntryModel)
    private readonly model: Repository<LedgerEntryModel>,
  ) {}

  // Recording the same sale twice (say, an event delivered again) is a no-op:
  // (source, sourceId) is unique.
  async record(entry: NewLedgerEntry): Promise<void> {
    await this.model
      .createQueryBuilder()
      .insert()
      .into(LedgerEntryModel)
      .values(entry)
      .orIgnore()
      .execute();
  }

  findAll(shopId: string): Promise<LedgerEntryModel[]> {
    return this.model.find({ where: { shopId }, order: { createdAt: 'DESC' } });
  }
}
