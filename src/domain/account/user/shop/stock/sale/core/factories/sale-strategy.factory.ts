import { Injectable } from '@nestjs/common';
import { SaleType } from '../../../../../../../../model';
import { UnknownSaleTypeError } from '../sale.errors';
import { CreditSaleStrategy } from '../strategies/credit-sale.strategy';
import { PaidSaleStrategy } from '../strategies/paid-sale.strategy';
import { QuotationSaleStrategy } from '../strategies/quotation-sale.strategy';
import { SaleCreationStrategy } from '../strategies/sale-creation.strategy';

// Picks how to create a sale from the request's sale type. The service never
// learns which strategy it got.
@Injectable()
export class SaleStrategyFactory {
  constructor(
    private readonly paid: PaidSaleStrategy,
    private readonly credit: CreditSaleStrategy,
    private readonly quotation: QuotationSaleStrategy,
  ) {}

  getStrategy(type: SaleType): SaleCreationStrategy {
    switch (type) {
      case 'paid':
        return this.paid;
      case 'credit':
        return this.credit;
      case 'quotation':
        return this.quotation;
      default:
        throw new UnknownSaleTypeError(type);
    }
  }
}
