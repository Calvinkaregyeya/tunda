// End-to-end tests drop every table before they run, so they must only ever
// point at a throwaway database.
export function applyTestEnv(): void {
  process.env.DB_DATABASE ??= 'tunda_test';
  process.env.DB_RESET ??= 'true';
  if (process.env.DB_RESET === 'true' && !process.env.DB_DATABASE.endsWith('_test')) {
    throw new Error(
      `Refusing to reset "${process.env.DB_DATABASE}": end-to-end tests only run against a database whose name ends in _test`,
    );
  }
}
