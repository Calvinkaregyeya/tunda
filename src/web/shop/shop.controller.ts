import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../domain/auth/auth-user';
import { ShopService } from '../../domain/shop/shop.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { ResponseMessage } from '../response-message.decorator';
import { AddShopOwnerDto } from './dto/add-shop-owner.dto';
import { CreateShopDto } from './dto/create-shop.dto';

// The caller's own shops. No x-shop header here: these routes find the shop
// through the signed-in user's ownership.
@ApiTags('shops')
@Controller('shops')
export class ShopController {
  constructor(private readonly shopService: ShopService) {}

  @Post()
  @ResponseMessage('Shop opened')
  open(@Body() dto: CreateShopDto, @CurrentUser() user: AuthUser) {
    return this.shopService.open(dto.name, user.id);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.shopService.list(user.id);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.shopService.get(id, user.id);
  }

  @Get(':id/owners')
  owners(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.shopService.owners(id, user.id);
  }

  @Post(':id/owners')
  @ResponseMessage('Owner added')
  addOwner(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddShopOwnerDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopService.addOwner(id, user.id, dto.email);
  }
}
