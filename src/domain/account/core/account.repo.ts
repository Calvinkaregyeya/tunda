import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountModel } from '../../../model';

@Injectable()
export class AccountRepository {
  constructor(
    @InjectRepository(AccountModel) private readonly model: Repository<AccountModel>,
  ) {}

  create(name: string): Promise<AccountModel> {
    return this.model.save(this.model.create({ name }));
  }

  findById(id: string): Promise<AccountModel | null> {
    return this.model.findOneBy({ id });
  }
}
