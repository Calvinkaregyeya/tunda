import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MemberCreationStrategy } from '../../../domain/account/user/core/strategies/member-creation.strategy';
import { OwnerCreationStrategy } from '../../../domain/account/user/core/strategies/owner-creation.strategy';
import { UserAccountRepository } from '../../../domain/account/user/core/user-account.repo';
import { UserService } from '../../../domain/account/user/core/user.service';
import { UserRepository } from '../../../domain/account/user/core/user.repo';
import { UserAccountModel, UserModel } from '../../../model';
import { AccountModule } from '../account.module';
import { UserAccountController } from './user-account.controller';

// Users depend on accounts: this imports AccountModule, and AccountModule
// knows nothing about users. Auth and shop sit under the user and import this.
@Module({
  imports: [TypeOrmModule.forFeature([UserModel, UserAccountModel]), AccountModule],
  controllers: [UserAccountController],
  providers: [
    UserRepository,
    UserAccountRepository,
    UserService,
    // The two ways a user is created: auth signs people up, shop adds them.
    OwnerCreationStrategy,
    MemberCreationStrategy,
  ],
  exports: [UserRepository, UserAccountRepository, OwnerCreationStrategy, MemberCreationStrategy],
})
export class UserModule {}
