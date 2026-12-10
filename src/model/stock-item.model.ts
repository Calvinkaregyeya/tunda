import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { decimal } from './decimal.transformer';
import { ShopModel } from './shop.model';
import { UuidColumn } from './uuid-column';

// A stock item knows its shop and nothing else: no list of sales, no list of
// procurements. Those point at the stock item, never the other way round.
@Entity('stock_items')
@Unique('uq_stock_items_shop_sku', ['shopId', 'sku'])
export class StockItemModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  shopId: string;

  @ManyToOne(() => ShopModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shopId' })
  shop?: ShopModel;

  @Column({ length: 64 })
  sku: string;

  @Column({ length: 160 })
  name: string;

  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  sellingPrice: number;

  @Column('decimal', { precision: 18, scale: 2, default: 0, transformer: decimal })
  quantity: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
