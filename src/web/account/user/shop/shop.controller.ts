import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../../../domain/account/user/core/auth-user';
import { ShopService } from '../../../../domain/account/user/shop/core/shop.service';
import { CurrentUser } from '../../../auth/current-user.decorator';
import { ResponseMessage } from '../../../response-message.decorator';
import { AccountRoles } from '../../account-roles.decorator';
import { AccountGuard, type CurrentAccount as Account } from '../../account.guard';
import { CurrentAccount } from '../../current-account.decorator';
import { AddShopUserDto } from './dto/add-shop-user.dto';
import { CreateShopDto } from './dto/create-shop.dto';

// The shops of the current account that the caller works in. No x-shop header
// here: these routes name the shop in the path.
@ApiTags('shops')
@UseGuards(AccountGuard)
@Controller('shops')
export class ShopController {
  constructor(private readonly shopService: ShopService) {}

  @Post()
  @AccountRoles('owner')
  @ResponseMessage('Shop opened')
  open(@Body() dto: CreateShopDto, @CurrentAccount() account: Account, @CurrentUser() user: AuthUser) {
    return this.shopService.open(dto.name, account.id, user.id);
  }

  @Get()
  list(@CurrentAccount() account: Account, @CurrentUser() user: AuthUser) {
    return this.shopService.list(account.id, user.id);
  }

  @Get(':id')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAccount() account: Account,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopService.get(id, account.id, user.id);
  }

  @Get(':id/users')
  users(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAccount() account: Account,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopService.users(id, account.id, user.id);
  }

  // Creates the user, as a member of this account, working in this shop.
  @Post(':id/users')
  @AccountRoles('owner')
  @ResponseMessage('User added')
  addUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddShopUserDto,
    @CurrentAccount() account: Account,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopService.addUser(id, account.id, user.id, dto);
  }
}
