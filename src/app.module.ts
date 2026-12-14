import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  addTransactionalDataSource,
  deleteDataSourceByName,
} from 'typeorm-transactional';
import { databaseOptions } from './config/database.options';
import { EventsModule } from './events';
import { AccountModule } from './web/account/account.module';
import { AuthModule } from './web/account/user/auth/auth.module';
import { ExpenseModule } from './web/account/user/shop/expenses/expense.module';
import { LedgerModule } from './web/account/user/shop/ledger/ledger.module';
import { ShopModule } from './web/account/user/shop/shop.module';
import { BulkProcurementModule } from './web/account/user/shop/stock/procurement/bulk-procurement/bulk-procurement.module';
import { ProcurementModule } from './web/account/user/shop/stock/procurement/procurement.module';
import { SaleModule } from './web/account/user/shop/stock/sale/sale.module';
import { StockModule } from './web/account/user/shop/stock/stock.module';
import { UserModule } from './web/account/user/user.module';
import { AuthGuard } from './web/auth/auth.guard';
import { DatabaseErrorFilter } from './web/database-error.filter';
import { DomainErrorFilter } from './web/domain-error.filter';
import { IntegrationErrorFilter } from './web/integration-error.filter';
import { HealthModule } from './web/health/health.module';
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
    // In-process publish/subscribe: sale publishes SaleCompleted, the ledger
    // subscribes to it.
    EventsModule,
    HealthModule,
    // The tree, root first: account → user → auth and shop → shop's modules.
    AccountModule,
    UserModule,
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
    // Errors in business terms, a file or other input from outside the app
    // that can't be used, then the database's own as a safety net.
    { provide: APP_FILTER, useClass: DomainErrorFilter },
    { provide: APP_FILTER, useClass: IntegrationErrorFilter },
    { provide: APP_FILTER, useClass: DatabaseErrorFilter },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
export class AppModule {}
