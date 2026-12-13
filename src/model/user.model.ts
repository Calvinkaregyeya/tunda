import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

// Someone who can sign in. A user owns shops (ShopModel.ownerId).
@Entity('users')
@Unique('uq_users_email', ['email'])
export class UserModel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Stored lower-cased, so one address can't register twice.
  @Column({ length: 254 })
  email: string;

  @Column({ length: 160 })
  name: string;

  // A salted scrypt hash, never the password. `select: false` keeps it out of
  // every query unless one asks for it (only sign-in does).
  @Column({ length: 255, select: false })
  passwordHash: string;

  @CreateDateColumn()
  createdAt: Date;
}
