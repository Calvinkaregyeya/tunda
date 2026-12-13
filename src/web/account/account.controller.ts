import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AccountService } from '../../domain/account/core/account.service';
import { AccountGuard, type CurrentAccount as Account } from './account.guard';
import { CurrentAccount } from './current-account.decorator';

@ApiTags('accounts')
@UseGuards(AccountGuard)
@Controller('accounts')
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  // The account the caller's token is for, and their role in it.
  @Get('current')
  async current(@CurrentAccount() account: Account) {
    const { id, name, createdAt } = await this.accountService.get(account.id);
    return { id, name, role: account.role, createdAt };
  }
}
