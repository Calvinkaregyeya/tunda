import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from '../../../../domain/account/user/auth/auth.service';
import type { AuthUser } from '../../../../domain/account/user/core/auth-user';
import { CurrentUser } from '../../../auth/current-user.decorator';
import { Public } from '../../../auth/public.decorator';
import { ResponseMessage } from '../../../response-message.decorator';
import { LoginDto } from './dto/login.dto';
import { SelectAccountDto } from './dto/select-account.dto';
import { SignUpDto } from './dto/sign-up.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // A new user and a new account they own. The token is already for that account.
  @Public()
  @Post('signup')
  @ResponseMessage('Signed up')
  signUp(@Body() dto: SignUpDto) {
    return this.authService.signUp(dto);
  }

  // A token that can only choose an account, and the accounts to choose from.
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Signed in')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.phone, dto.password);
  }

  // A token for one of the caller's accounts.
  @Post('select-account')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Account selected')
  selectAccount(@Body() dto: SelectAccountDto, @CurrentUser() user: AuthUser) {
    return this.authService.selectAccount(user, dto.accountId);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.authService.me(user.id);
  }
}
