import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountRepository } from '../../domain/account/core/account.repo';
import { AccountService } from '../../domain/account/core/account.service';
import { AccountModel } from '../../model';
import { AccountController } from './account.controller';
import { AccountGuard } from './account.guard';

// The root of the tree: it imports no other Tunda module. UserModule imports
// it, and ShopModule imports UserModule.
@Module({
  imports: [TypeOrmModule.forFeature([AccountModel])],
  controllers: [AccountController],
  providers: [AccountRepository, AccountService, AccountGuard],
  exports: [AccountRepository, AccountService, AccountGuard],
})
export class AccountModule {}
