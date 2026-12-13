import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import type { UserShopModel } from './user-shop.model';

@Entity('shops')
export class ShopModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  // The users who own the shop. Only they can reach its data. A user has no
  // relation back: users come before shops and know nothing about them.
  @OneToMany('UserShopModel', 'shop')
  owners?: UserShopModel[];

  @CreateDateColumn()
  createdAt: Date;
}
