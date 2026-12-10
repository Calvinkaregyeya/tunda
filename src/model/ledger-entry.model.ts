import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { decimal } from './decimal.transformer';
import { ShopModel } from './shop.model';
import { UuidColumn } from './uuid-column';

export const LEDGER_SOURCES = ['sale', 'expense'] as const;
export type LedgerSource = (typeof LEDGER_SOURCES)[number];

// One line in the shop's ledger. It keeps the id of what it records (a sale,
// an expense) but has no foreign key to those tables: the ledger learns about
// them from events, and never depends on their modules.
@Entity('ledger_entries')
@Unique('uq_ledger_entries_source', ['source', 'sourceId'])
@Index('idx_ledger_entries_shop_created', ['shopId', 'createdAt'])
export class LedgerEntryModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  shopId: string;

  @ManyToOne(() => ShopModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shopId' })
  shop?: ShopModel;

  @Column({ type: 'varchar', length: 16 })
  source: LedgerSource;

  @UuidColumn()
  sourceId: string;

  // Money in is positive, money out is negative.
  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  amount: number;

  @Column({ length: 255 })
  description: string;

  @CreateDateColumn()
  createdAt: Date;
}
