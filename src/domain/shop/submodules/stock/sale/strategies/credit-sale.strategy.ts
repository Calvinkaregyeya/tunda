import { Injectable } from '@nestjs/common';
import { SaleCreationStrategy } from './sale-creation.strategy';

// The customer takes the goods now and pays later.
@Injectable()
export class CreditSaleStrategy extends SaleCreationStrategy {
  readonly type = 'credit';
  readonly completesSale = true;
  protected readonly reducesStock = true;

  protected amountPaid(): number {
    return 0;
  }
}
