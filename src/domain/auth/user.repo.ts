import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { UserModel } from '../../model';
import { EmailTakenError } from './auth.errors';

export interface NewUser {
  email: string;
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
      // Two sign-ups with the same email at the same moment: the unique index
      // lets only one through.
      if (error instanceof QueryFailedError && (error as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new EmailTakenError(user.email);
      }
      throw error;
    }
  }

  findByEmail(email: string): Promise<UserModel | null> {
    return this.model.findOneBy({ email });
  }

  // The only query that reads the password hash.
  findByEmailWithPassword(email: string): Promise<UserModel | null> {
    return this.model
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  findById(id: string): Promise<UserModel | null> {
    return this.model.findOneBy({ id });
  }
}
