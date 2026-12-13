import { Injectable } from '@nestjs/common';
import { SaleCreationStrategy } from './sale-creation.strategy';

// A price quote: nothing leaves the shelf and nothing is paid, so the stock
// stays as it is and the ledger never hears about it.
@Injectable()
export class QuotationSaleStrategy extends SaleCreationStrategy {
  readonly type = 'quotation';
  readonly completesSale = false;
  protected readonly reducesStock = false;

  protected amountPaid(): number {
    return 0;
  }
}
