import { QueryFailedError } from 'typeorm';

// MySQL's error codes, as the mysql2 driver reports them on a QueryFailedError.
// Repositories use them to turn a constraint the database enforced into a
// domain error; DatabaseErrorFilter uses them as the safety net for any that a
// repository didn't handle.
export const MYSQL_ERRORS = {
  // A unique index refused a second row with the same values.
  duplicateEntry: ['ER_DUP_ENTRY'],
  // A foreign key points at a row that doesn't exist.
  missingReference: ['ER_NO_REFERENCED_ROW', 'ER_NO_REFERENCED_ROW_2'],
  // A row can't be deleted or changed while other rows point at it.
  stillReferenced: ['ER_ROW_IS_REFERENCED', 'ER_ROW_IS_REFERENCED_2'],
  // A value the column can't hold: too long, out of range, missing, or the wrong type.
  invalidValue: [
    'ER_DATA_TOO_LONG',
    'ER_WARN_DATA_OUT_OF_RANGE',
    'ER_BAD_NULL_ERROR',
    'ER_NO_DEFAULT_FOR_FIELD',
    'ER_TRUNCATED_WRONG_VALUE',
    'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD',
    'ER_CHECK_CONSTRAINT_VIOLATED',
  ],
} as const;

export type MysqlErrorGroup = keyof typeof MYSQL_ERRORS;

export function mysqlErrorCode(error: unknown): string | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  const { code } = error.driverError as { code?: unknown };
  return typeof code === 'string' ? code : undefined;
}

export function mysqlErrorGroup(error: unknown): MysqlErrorGroup | undefined {
  const code = mysqlErrorCode(error);
  if (!code) return undefined;
  const groups = Object.keys(MYSQL_ERRORS) as MysqlErrorGroup[];
  return groups.find((group) => (MYSQL_ERRORS[group] as readonly string[]).includes(code));
}

export function isDuplicateEntry(error: unknown): boolean {
  return mysqlErrorGroup(error) === 'duplicateEntry';
}
