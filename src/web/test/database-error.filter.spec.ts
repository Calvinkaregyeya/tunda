import { ArgumentsHost, Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { DatabaseErrorFilter } from '../database-error.filter';

describe('DatabaseErrorFilter', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  // A QueryFailedError as TypeORM builds it from a mysql2 error.
  function mysqlError(code: string, message: string) {
    return new QueryFailedError('INSERT INTO `users` ...', ['+256772000001'], Object.assign(new Error(message), { code }));
  }

  function answer(error: QueryFailedError) {
    const response = { status: jest.fn(), json: jest.fn() };
    response.status.mockReturnValue(response);
    const host = {
      switchToHttp: () => ({ getResponse: () => response }),
    } as unknown as ArgumentsHost;
    new DatabaseErrorFilter().catch(error, host);
    return { status: response.status.mock.calls[0][0], body: response.json.mock.calls[0][0] };
  }

  it('answers a unique index the domain missed with 409, without the SQL or the values', () => {
    const { status, body } = answer(
      mysqlError('ER_DUP_ENTRY', "Duplicate entry '+256772000001' for key 'users.uq_users_phone'"),
    );
    expect(status).toBe(409);
    expect(body).toEqual({
      statusCode: 409,
      error: 'DuplicateEntry',
      message: 'A record with the same details already exists',
    });
    expect(JSON.stringify(body)).not.toContain('+256772000001');
  });

  it('answers a foreign key to a missing row with 422', () => {
    expect(answer(mysqlError('ER_NO_REFERENCED_ROW_2', 'Cannot add or update a child row')).status).toBe(422);
  });

  it('answers deleting a row others still point at with 409', () => {
    expect(answer(mysqlError('ER_ROW_IS_REFERENCED_2', 'Cannot delete or update a parent row')).status).toBe(409);
  });

  it('answers a value the column cannot hold with 422', () => {
    expect(answer(mysqlError('ER_DATA_TOO_LONG', "Data too long for column 'name'")).status).toBe(422);
  });

  it('keeps any other database failure a plain 500', () => {
    const { status, body } = answer(mysqlError('ER_LOCK_DEADLOCK', 'Deadlock found'));
    expect(status).toBe(500);
    expect(body).toEqual({ statusCode: 500, message: 'Internal server error' });
  });
});
