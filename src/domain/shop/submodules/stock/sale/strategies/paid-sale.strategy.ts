import { Injectable } from '@nestjs/common';
import { SaleCreationStrategy } from './sale-creation.strategy';

// The customer pays in full now.
@Injectable()
export class PaidSaleStrategy extends SaleCreationStrategy {
  readonly type = 'paid';
  readonly completesSale = true;
  protected readonly reducesStock = true;

  protected amountPaid(total: number): number {
    return total;
  }
}
