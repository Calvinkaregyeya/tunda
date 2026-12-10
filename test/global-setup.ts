import { createConnection } from 'mysql2/promise';
import { applyTestEnv } from './test-env';

// Create the test database if it doesn't exist yet. The app then drops its
// tables and runs every migration, so each run starts from an empty schema.
export default async function globalSetup(): Promise<void> {
  applyTestEnv();
  const connection = await createConnection({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3308),
    user: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? 'tunda',
  });
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_DATABASE}\``);
  await connection.end();
}
