import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isDuplicateEntry } from '../../../../database/mysql-errors';
import { UserModel } from '../../../../model';
import { PhoneTakenError } from './user.errors';

export interface NewUser {
  phone: string;
  name: string;
  passwordHash: string;
}

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserModel) private readonly model: Repository<UserModel>,
  ) {}

  async create(user: NewUser): Promise<UserModel> {
    try {
      return await this.model.save(this.model.create(user));
    } catch (error) {
      // Two requests with the same phone at the same moment: the unique index
      // lets only one through.
      if (isDuplicateEntry(error)) throw new PhoneTakenError(user.phone);
      throw error;
    }
  }

  findByPhone(phone: string): Promise<UserModel | null> {
    return this.model.findOneBy({ phone });
  }

  // The only query that reads the password hash.
  findByPhoneWithPassword(phone: string): Promise<UserModel | null> {
    return this.model
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.phone = :phone', { phone })
      .getOne();
  }

  findById(id: string): Promise<UserModel | null> {
    return this.model.findOneBy({ id });
  }
}
