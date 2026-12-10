import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimal } from './decimal.transformer';
import { ShopModel } from './shop.model';
import { StockItemModel } from './stock-item.model';
import { UuidColumn } from './uuid-column';

// Stock coming in: a procurement points at the stock item it restocks.
@Entity('procurements')
@Index('idx_procurements_shop_created', ['shopId', 'createdAt'])
export class ProcurementModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  shopId: string;

  @ManyToOne(() => ShopModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shopId' })
  shop?: ShopModel;

  @UuidColumn()
  stockItemId: string;

  @ManyToOne(() => StockItemModel, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'stockItemId' })
  stockItem?: StockItemModel;

  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  quantity: number;

  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  unitCost: number;

  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  totalCost: number;

  @Column({ type: 'varchar', length: 160, nullable: true })
  supplier: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
