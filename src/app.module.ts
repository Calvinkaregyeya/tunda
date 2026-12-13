import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  addTransactionalDataSource,
  deleteDataSourceByName,
} from 'typeorm-transactional';
import { databaseOptions } from './config/database.options';
import { AuthGuard } from './web/auth/auth.guard';
import { AuthModule } from './web/auth/auth.module';
import { BulkProcurementModule } from './web/shop/submodules/stock/procurement/bulk-procurement/bulk-procurement.module';
import { DomainErrorFilter } from './web/domain-error.filter';
import { ExpenseModule } from './web/shop/submodules/expenses/expense.module';
import { HealthModule } from './web/health/health.module';
import { LedgerModule } from './web/shop/submodules/ledger/ledger.module';
import { ProcurementModule } from './web/shop/submodules/stock/procurement/procurement.module';
import { SaleModule } from './web/shop/submodules/stock/sale/sale.module';
import { ShopModule } from './web/shop/shop.module';
import { StockModule } from './web/shop/submodules/stock/stock.module';
import { SuccessResponseInterceptor } from './web/success-response.interceptor';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...databaseOptions(), migrationsRun: true }),
      // Register the data source with typeorm-transactional so @Transactional()
      // can hand the same transaction to every repository in a call.
      dataSourceFactory: async (options) => {
        if (!options) throw new Error('Missing database options');
        // An end-to-end test boots the app more than once in one process.
        deleteDataSourceByName('default');
        return addTransactionalDataSource(new DataSource(options));
      },
    }),
    // In-process events: sale publishes SaleCompleted, ledger listens.
    EventEmitterModule.forRoot(),
    HealthModule,
    AuthModule,
    ShopModule,
    ExpenseModule,
    StockModule,
    ProcurementModule,
    BulkProcurementModule,
    SaleModule,
    LedgerModule,
  ],
  providers: [
    // Every route needs a signed-in caller unless it's marked @Public().
    { provide: APP_GUARD, useClass: AuthGuard },
    // Every successful response is { success, message, data }.
    { provide: APP_INTERCEPTOR, useClass: SuccessResponseInterceptor },
    { provide: APP_FILTER, useClass: DomainErrorFilter },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
export class AppModule {}
