import { Injectable } from '@nestjs/common';
import { Transactional } from 'typeorm-transactional';
import { EventBus, ExpenseRecordedEvent } from '../../../../../../events';
import { ExpenseModel } from '../../../../../../model';
import { ExpenseRepository } from './expense.repo';

// Money the shop spends (rent, transport, ...). Like sale, it tells the ledger
// through an event and depends only on the shop.
@Injectable()
export class ExpenseService {
  constructor(
    private readonly expenseRepository: ExpenseRepository,
    private readonly events: EventBus,
  ) {}

  @Transactional()
  async record(shopId: string, description: string, amount: number): Promise<ExpenseModel> {
    const expense = await this.expenseRepository.create(shopId, description, amount);
    this.events.publishAfterCommit(
      new ExpenseRecordedEvent(shopId, expense.id, expense.description, expense.amount),
    );
    return expense;
  }

  list(shopId: string): Promise<ExpenseModel[]> {
    return this.expenseRepository.findAll(shopId);
  }
}
