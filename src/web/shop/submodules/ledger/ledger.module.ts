import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LedgerListener } from '../../../../domain/shop/submodules/ledger/ledger.listener';
import { LedgerRepository } from '../../../../domain/shop/submodules/ledger/ledger.repo';
import { LedgerService } from '../../../../domain/shop/submodules/ledger/ledger.service';
import { LedgerEntryModel } from '../../../../model';
import { ShopModule } from '../../shop.module';
import { LedgerController } from './ledger.controller';

// Ledger imports only the shop. It hears about sales through events, so it
// never imports SaleModule, and SaleModule never imports it.
@Module({
  imports: [TypeOrmModule.forFeature([LedgerEntryModel]), ShopModule],
  controllers: [LedgerController],
  providers: [LedgerRepository, LedgerService, LedgerListener],
})
export class LedgerModule {}
