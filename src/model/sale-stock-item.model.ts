import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from './decimal.transformer';
import { SaleModel } from './sale.model';
import { StockItemModel } from './stock-item.model';
import { UuidColumn } from './uuid-column';

// One line of a sale: which stock item, how many, at what price. This is the
// link between sale and stock, and it belongs to the sale.
@Entity('sale_stock_items')
export class SaleStockItemModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  saleId: string;

  @ManyToOne(() => SaleModel, (sale) => sale.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'saleId' })
  sale?: SaleModel;

  @UuidColumn()
  stockItemId: string;

  @ManyToOne(() => StockItemModel, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'stockItemId' })
  stockItem?: StockItemModel;

  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  quantity: number;

  // The selling price when the sale was made, so later price changes don't
  // rewrite old sales.
  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  price: number;

  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  lineTotal: number;
}
