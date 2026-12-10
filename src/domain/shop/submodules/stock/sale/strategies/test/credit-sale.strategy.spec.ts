import { CreditSaleStrategy } from '../credit-sale.strategy';
import { strategyTestKit } from './strategy-test-kit';

describe('CreditSaleStrategy', () => {
  const stock = { 'item-a': { sellingPrice: 1000, quantity: 5 } };

  it('reduces stock but records nothing paid yet', async () => {
    const kit = strategyTestKit(stock);
    const sale = await new CreditSaleStrategy(...kit.deps).create('shop-1', [
      { stockItemId: 'item-a', quantity: 2 },
    ]);

    expect(kit.saleRepository.create).toHaveBeenCalledWith('shop-1', 'credit');
    expect(kit.stockItemRepository.reduce).toHaveBeenCalledWith('item-a', 2, 'shop-1');
    expect(sale.total).toBe(2000);
    expect(sale.amountPaid).toBe(0);
  });

  it('completes the sale', () => {
    expect(new CreditSaleStrategy(...strategyTestKit(stock).deps).completesSale).toBe(true);
  });
});
