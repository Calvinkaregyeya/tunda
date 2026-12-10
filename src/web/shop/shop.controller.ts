import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ShopService } from '../../domain/shop/shop.service';
import { CreateShopDto } from './dto/create-shop.dto';

@ApiTags('shops')
@Controller('shops')
export class ShopController {
  constructor(private readonly shopService: ShopService) {}

  @Post()
  open(@Body() dto: CreateShopDto) {
    return this.shopService.open(dto.name);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.shopService.get(id);
  }
}
