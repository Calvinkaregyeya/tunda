import { Injectable } from '@nestjs/common';
import { LedgerEntryModel } from '../../../../../../model';
import { round2 } from '../../../../../money';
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

  // The balance is added up from the entries returned with it, so the two
  // always agree. (Two separate queries could each see a different moment: an
  // entry recorded by the listener in between would be listed but not counted.)
  async get(shopId: string): Promise<Ledger> {
    const entries = await this.ledgerRepository.findAll(shopId);
    const balance = round2(entries.reduce((sum, entry) => sum + entry.amount, 0));
    return { balance, entries };
  }
}
