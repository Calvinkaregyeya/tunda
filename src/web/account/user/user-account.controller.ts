import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../../domain/account/user/core/auth-user';
import { UserService } from '../../../domain/account/user/core/user.service';
import { CurrentUser } from '../../auth/current-user.decorator';
import { ResponseMessage } from '../../response-message.decorator';
import { AccountGuard, type CurrentAccount as Account } from '../account.guard';
import { CurrentAccount } from '../current-account.decorator';
import { CreateAccountDto } from './dto/create-account.dto';

// The accounts the caller is in, and who is in the current one. A user can be
// in many accounts: they sign up into one, and can open more here.
@ApiTags('accounts')
@Controller('accounts')
export class UserAccountController {
  constructor(private readonly userService: UserService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.userService.list(user.id);
  }

  // A new account the caller owns. Choose it with POST /auth/select-account.
  @Post()
  @ResponseMessage('Account opened')
  open(@Body() dto: CreateAccountDto, @CurrentUser() user: AuthUser) {
    return this.userService.open(user.id, dto.name);
  }

  @Get('current/users')
  @UseGuards(AccountGuard)
  members(@CurrentAccount() account: Account) {
    return this.userService.members(account.id);
  }
}
