import { join } from 'path';
import { DataSourceOptions } from 'typeorm';
import { models } from '../model';

// Compiled code (dist/) loads .js migrations; ts-node (the migration CLI) loads .ts.
const ext = __filename.endsWith('.ts') ? 'ts' : 'js';

export function databaseOptions(): DataSourceOptions {
  return {
    type: 'mysql',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3308),
    username: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? 'tunda',
    database: process.env.DB_DATABASE ?? 'tunda',
    entities: models,
    migrations: [join(__dirname, '..', 'migrations', `*.${ext}`)],
    // The schema only ever changes through migrations.
    synchronize: false,
    // Tests only: start every run from an empty database.
    dropSchema: process.env.DB_RESET === 'true',
  };
}
