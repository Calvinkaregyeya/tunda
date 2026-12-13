import { CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ShopModel } from './shop.model';
import { UserModel } from './user.model';
import { UuidColumn } from './uuid-column';

// One user working in one shop. A shop has many users and a user can work in
// many shops. This is the link between user and shop, and it belongs to the
// shop: shops depend on users, users know nothing about shops (just as a sale
// line belongs to the sale, not to the stock item).
@Entity('user_shops')
@Unique('uq_user_shops_user_shop', ['userId', 'shopId'])
export class UserShopModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  shopId: string;

  @ManyToOne(() => ShopModel, (shop) => shop.users, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shopId' })
  shop?: ShopModel;

  @UuidColumn()
  userId: string;

  @ManyToOne(() => UserModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: UserModel;

  // When this user joined the shop.
  @CreateDateColumn()
  createdAt: Date;
}
