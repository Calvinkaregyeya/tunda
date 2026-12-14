import { StockItemModel } from '../../../../../../../model';
import { MissingStockItemDetailsError } from '../stock.errors';
import { NewStockItem, StockItemRepository } from '../stock.repo';
import { StockService } from '../stock.service';

describe('StockService', () => {
  describe('findOrCreate', () => {
    function setup(existing: StockItemModel | null) {
      const stockItemRepository = {
        findBySku: jest.fn().mockResolvedValue(existing),
        create: jest.fn(async (item: NewStockItem) =>
          Object.assign(new StockItemModel(), { id: 'new-id', quantity: 0, ...item }),
        ),
      };
      const service = new StockService(stockItemRepository as unknown as StockItemRepository);
      return { service, stockItemRepository };
    }

    it('returns an SKU already in the shop as it is, whatever details come with it', async () => {
      const rice = Object.assign(new StockItemModel(), { id: 'rice-id', sku: 'RICE', name: 'Rice 5kg' });
      const { service, stockItemRepository } = setup(rice);

      await expect(
        service.findOrCreate({ shopId: 'shop-1', sku: 'RICE', name: 'Another name', sellingPrice: 1 }),
      ).resolves.toEqual({ item: rice, created: false });
      expect(stockItemRepository.findBySku).toHaveBeenCalledWith('RICE', 'shop-1');
      expect(stockItemRepository.create).not.toHaveBeenCalled();
    });

    it('creates a new SKU from its name and selling price', async () => {
      const { service, stockItemRepository } = setup(null);

      const { item, created } = await service.findOrCreate({
        shopId: 'shop-1',
        sku: 'OIL',
        name: 'Oil 1L',
        sellingPrice: 9000,
      });

      expect(created).toBe(true);
      expect(item.id).toBe('new-id');
      expect(stockItemRepository.create).toHaveBeenCalledWith({
        shopId: 'shop-1',
        sku: 'OIL',
        name: 'Oil 1L',
        sellingPrice: 9000,
      });
    });

    it.each([
      ['no name', { sellingPrice: 9000 }],
      ['no selling price', { name: 'Oil 1L' }],
      ['a selling price of 0', { name: 'Oil 1L', sellingPrice: 0 }],
      ['a negative selling price', { name: 'Oil 1L', sellingPrice: -5 }],
    ])('refuses to create a new SKU with %s', async (_case, details) => {
      const { service, stockItemRepository } = setup(null);

      await expect(
        service.findOrCreate({ shopId: 'shop-1', sku: 'OIL', ...details }),
      ).rejects.toBeInstanceOf(MissingStockItemDetailsError);
      expect(stockItemRepository.create).not.toHaveBeenCalled();
    });
  });
});
