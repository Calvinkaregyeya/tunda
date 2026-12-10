import { Injectable } from '@nestjs/common';
import { LedgerEntryModel } from '../../../../model';
import { NewLedgerEntry, LedgerRepository } from './ledger.repo';

export interface Ledger {
  balance: number;
  entries: LedgerEntryModel[];
}

@Injectable()
export class LedgerService {
  constructor(private readonly ledgerRepository: LedgerRepository) {}

  record(entry: NewLedgerEntry): Promise<void> {
    return this.ledgerRepository.record(entry);
  }

  async get(shopId: string): Promise<Ledger> {
    const [balance, entries] = await Promise.all([
      this.ledgerRepository.balance(shopId),
      this.ledgerRepository.findAll(shopId),
    ]);
    return { balance, entries };
  }
}
