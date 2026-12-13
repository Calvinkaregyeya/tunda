import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { AccountModel } from './account.model';
import { UserModel } from './user.model';
import { UuidColumn } from './uuid-column';

// owner: signed up and made the account; opens shops and adds people.
// member: added by an owner.
export const ACCOUNT_ROLES = ['owner', 'member'] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

// One user in one account. A user can be in many accounts, but in each account
// only once. The link belongs to the user side, because users depend on
// accounts (as a sale line belongs to the sale, and a user-shop link to the shop).
@Entity('user_accounts')
@Unique('uq_user_accounts_user_account', ['userId', 'accountId'])
export class UserAccountModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @UuidColumn()
  userId: string;

  @ManyToOne(() => UserModel, (user) => user.accounts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: UserModel;

  @UuidColumn()
  accountId: string;

  @ManyToOne(() => AccountModel, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'accountId' })
  account?: AccountModel;

  @Column({ type: 'varchar', length: 16 })
  role: AccountRole;

  // When they joined the account.
  @CreateDateColumn()
  createdAt: Date;
}
