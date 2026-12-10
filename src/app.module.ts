import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  addTransactionalDataSource,
  deleteDataSourceByName,
} from 'typeorm-transactional';
import { databaseOptions } from './config/database.options';
import { HealthModule } from './web/health/health.module';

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
    HealthModule,
  ],
})
export class AppModule {}
