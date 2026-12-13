import { InsufficientStockError, StockItemNotFoundError } from '../../../../core/stock.errors';
import { PaidSaleStrategy } from '../paid-sale.strategy';
import { strategyTestKit } from './strategy-test-kit';

describe('PaidSaleStrategy', () => {
  const stock = {
    'item-b': { sellingPrice: 2500.5, quantity: 1 },
    'item-a': { sellingPrice: 1000, quantity: 5 },
  };

  it('creates the sale, reduces stock for every item, and totals the lines', async () => {
    const kit = strategyTestKit(stock);
    const sale = await new PaidSaleStrategy(...kit.deps).create('shop-1', [
      { stockItemId: 'item-b', quantity: 1 },
      { stockItemId: 'item-a', quantity: 2 },
    ]);

    expect(kit.saleRepository.create).toHaveBeenCalledWith('shop-1', 'paid');
    expect(kit.stockItemRepository.reduce).toHaveBeenCalledTimes(2);
    expect(sale.total).toBe(4500.5);
    expect(sale.amountPaid).toBe(4500.5);
    expect(sale.lines).toHaveLength(2);
  });

  it('reduces stock in a fixed (id) order, whatever order the items came in', async () => {
    const kit = strategyTestKit(stock);
    await new PaidSaleStrategy(...kit.deps).create('shop-1', [
      { stockItemId: 'item-b', quantity: 1 },
      { stockItemId: 'item-a', quantity: 2 },
    ]);

    expect(kit.stockItemRepository.reduce.mock.calls.map((call) => call[0])).toEqual([
      'item-a',
      'item-b',
    ]);
  });

  it('prices each line at the selling price', async () => {
    const kit = strategyTestKit(stock);
    await new PaidSaleStrategy(...kit.deps).create('shop-1', [
      { stockItemId: 'item-a', quantity: 3 },
    ]);

    expect(kit.saleStockItemRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'sale-1' }),
      'item-a',
      3,
      1000,
    );
  });

  it('throws when a stock item does not exist in the shop', async () => {
    const kit = strategyTestKit(stock);
    await expect(
      new PaidSaleStrategy(...kit.deps).create('shop-1', [
        { stockItemId: 'missing', quantity: 1 },
      ]),
    ).rejects.toBeInstanceOf(StockItemNotFoundError);
    expect(kit.saleRepository.save).not.toHaveBeenCalled();
  });

  it('lets InsufficientStockError through, so the transaction rolls back', async () => {
    const kit = strategyTestKit(stock);
    kit.stockItemRepository.reduce.mockRejectedValueOnce(
      new InsufficientStockError('item-a', 99),
    );
    await expect(
      new PaidSaleStrategy(...kit.deps).create('shop-1', [
        { stockItemId: 'item-a', quantity: 99 },
      ]),
    ).rejects.toBeInstanceOf(InsufficientStockError);
    expect(kit.saleStockItemRepository.create).not.toHaveBeenCalled();
  });

  it('completes the sale', () => {
    expect(new PaidSaleStrategy(...strategyTestKit(stock).deps).completesSale).toBe(true);
  });
});
