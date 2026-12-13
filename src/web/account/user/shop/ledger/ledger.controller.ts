import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { LedgerService } from '../../../../../domain/account/user/shop/ledger/core/ledger.service';
import { ShopId } from '../shop-id.decorator';
import { ShopGuard } from '../shop.guard';

@ApiTags('ledger')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('ledger')
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  @Get()
  get(@ShopId() shopId: string) {
    return this.ledgerService.get(shopId);
  }
}
