import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { databaseOptions } from './database.options';

// Used by the TypeORM CLI: `pnpm migration:generate src/migrations/<Name>`.
export default new DataSource(databaseOptions());
