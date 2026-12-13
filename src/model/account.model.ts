import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

// The business: it holds the shops, and users belong to it. Accounts come
// first: users depend on accounts, shops depend on users. An account has no
// relation to either; they point at it.
@Entity('accounts')
export class AccountModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 160 })
  name: string;

  @CreateDateColumn()
  createdAt: Date;
}
