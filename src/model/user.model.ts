import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { UserAccountModel } from './user-account.model';

// Someone who can sign in. A user is created by signing up or by being added
// to a shop, and is known by their phone number: no two users share one.
@Entity('users')
@Unique('uq_users_phone', ['phone'])
export class UserModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // International format with no spaces, like +256772123456.
  @Column({ length: 20 })
  phone: string;

  @Column({ length: 160 })
  name: string;

  // A salted scrypt hash, never the password. `select: false` keeps it out of
  // every query unless one asks for it (only sign-in does).
  @Column({ length: 255, select: false })
  passwordHash: string;

  // The accounts the user belongs to. Users depend on accounts, so the user
  // knows its accounts; an account has no relation back. A user has no relation
  // to shops at all: shops come after users.
  @OneToMany('UserAccountModel', 'user')
  accounts?: UserAccountModel[];

  @CreateDateColumn()
  createdAt: Date;
}
