import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LedgerListener } from '../../../../../domain/account/user/shop/ledger/core/ledger.listener';
import { LedgerRepository } from '../../../../../domain/account/user/shop/ledger/core/ledger.repo';
import { LedgerService } from '../../../../../domain/account/user/shop/ledger/core/ledger.service';
import { LedgerEntryModel } from '../../../../../model';
import { ShopModule } from '../shop.module';
import { LedgerController } from './ledger.controller';

// Ledger imports only the shop. It hears about sales through events, so it
// never imports SaleModule, and SaleModule never imports it.
@Module({
  imports: [TypeOrmModule.forFeature([LedgerEntryModel]), ShopModule],
  controllers: [LedgerController],
  providers: [LedgerRepository, LedgerService, LedgerListener],
})
export class LedgerModule {}
