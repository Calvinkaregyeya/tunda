import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimal } from './decimal.transformer';
import type { SaleStockItemModel } from './sale-stock-item.model';
import { ShopModel } from './shop.model';
import { UuidColumn } from './uuid-column';

export const SALE_TYPES = ['paid', 'credit', 'quotation'] as const;
export type SaleType = (typeof SALE_TYPES)[number];

@Entity('sales')
@Index('idx_sales_shop_created', ['shopId', 'createdAt'])
export class SaleModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  shopId: string;

  @ManyToOne(() => ShopModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shopId' })
  shop?: ShopModel;

  @Column({ type: 'varchar', length: 16 })
  type: SaleType;

  // Rule: total = sum of the lines.
  @Column('decimal', { precision: 18, scale: 2, default: 0, transformer: decimal })
  total: number;

  @Column('decimal', { precision: 18, scale: 2, default: 0, transformer: decimal })
  amountPaid: number;

  @CreateDateColumn()
  createdAt: Date;

  // A sale knows its lines. Lines point at stock items; stock items know
  // nothing about sales.
  @OneToMany('SaleStockItemModel', 'sale')
  lines?: SaleStockItemModel[];
}
