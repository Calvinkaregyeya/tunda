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
import { UuidColumn } from './uuid-column';

@Entity('expenses')
@Index('idx_expenses_shop_created', ['shopId', 'createdAt'])
export class ExpenseModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  shopId: string;

  @ManyToOne(() => ShopModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shopId' })
  shop?: ShopModel;

  @Column({ length: 160 })
  description: string;

  @Column('decimal', { precision: 18, scale: 2, transformer: decimal })
  amount: number;

  @CreateDateColumn()
  createdAt: Date;
}
