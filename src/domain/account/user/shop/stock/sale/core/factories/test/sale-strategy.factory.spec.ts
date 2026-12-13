import { SaleType } from '../../../../../../../../../model';
import { UnknownSaleTypeError } from '../../sale.errors';
import { CreditSaleStrategy } from '../../strategies/credit-sale.strategy';
import { PaidSaleStrategy } from '../../strategies/paid-sale.strategy';
import { QuotationSaleStrategy } from '../../strategies/quotation-sale.strategy';
import { strategyTestKit } from '../../strategies/test/strategy-test-kit';
import { SaleStrategyFactory } from '../sale-strategy.factory';

describe('SaleStrategyFactory', () => {
  const { deps } = strategyTestKit({});
  const paid = new PaidSaleStrategy(...deps);
  const credit = new CreditSaleStrategy(...deps);
  const quotation = new QuotationSaleStrategy(...deps);
  const factory = new SaleStrategyFactory(paid, credit, quotation);

  it.each([
    ['paid', paid],
    ['credit', credit],
    ['quotation', quotation],
  ] as const)('returns the %s strategy', (type, strategy) => {
    expect(factory.getStrategy(type)).toBe(strategy);
  });

  it('rejects an unknown sale type', () => {
    expect(() => factory.getStrategy('barter' as SaleType)).toThrow(UnknownSaleTypeError);
  });
});
