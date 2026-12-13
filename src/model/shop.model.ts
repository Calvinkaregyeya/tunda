import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { AccountModel } from './account.model';
import type { UserShopModel } from './user-shop.model';
import { UuidColumn } from './uuid-column';

@Entity('shops')
export class ShopModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  // The account the shop belongs to.
  @UuidColumn()
  accountId: string;

  @ManyToOne(() => AccountModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'accountId' })
  account?: AccountModel;

  // The users who work in the shop. Only they can reach its data.
  @OneToMany('UserShopModel', 'shop')
  users?: UserShopModel[];

  @CreateDateColumn()
  createdAt: Date;
}
