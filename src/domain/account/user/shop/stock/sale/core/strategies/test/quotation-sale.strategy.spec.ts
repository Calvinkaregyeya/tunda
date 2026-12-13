import { QuotationSaleStrategy } from '../quotation-sale.strategy';
import { strategyTestKit } from './strategy-test-kit';

describe('QuotationSaleStrategy', () => {
  const stock = { 'item-a': { sellingPrice: 1000, quantity: 1 } };

  it('prices the items without touching stock', async () => {
    const kit = strategyTestKit(stock);
    const sale = await new QuotationSaleStrategy(...kit.deps).create('shop-1', [
      { stockItemId: 'item-a', quantity: 3 },
    ]);

    expect(kit.saleRepository.create).toHaveBeenCalledWith('shop-1', 'quotation');
    expect(kit.stockItemRepository.reduce).not.toHaveBeenCalled();
    expect(sale.total).toBe(3000);
    expect(sale.amountPaid).toBe(0);
  });

  it('does not complete a sale', () => {
    expect(new QuotationSaleStrategy(...strategyTestKit(stock).deps).completesSale).toBe(false);
  });
});
