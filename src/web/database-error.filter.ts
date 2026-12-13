import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { MysqlErrorGroup, mysqlErrorCode, mysqlErrorGroup } from '../database/mysql-errors';

const responses: Record<MysqlErrorGroup, { status: HttpStatus; error: string; message: string }> = {
  duplicateEntry: {
    status: HttpStatus.CONFLICT,
    error: 'DuplicateEntry',
    message: 'A record with the same details already exists',
  },
  missingReference: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    error: 'MissingReference',
    message: 'This refers to a record that does not exist',
  },
  stillReferenced: {
    status: HttpStatus.CONFLICT,
    error: 'StillReferenced',
    message: 'This record is still in use by other records',
  },
  invalidValue: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    error: 'InvalidValue',
    message: 'A value is missing, too long, or out of range',
  },
};

// The safety net under the domain. Repositories turn the constraints they know
// about into domain errors (a taken phone number becomes PhoneTakenError, 409),
// and DomainErrorFilter answers those. A constraint nobody handled still
// reaches the database, and TypeORM throws QueryFailedError: this filter
// answers it with the right status instead of a 500, without sending SQL or
// the offending values to the client, and logs a warning so the missing
// domain error gets noticed. Anything else the database throws stays a 500.
@Catch(QueryFailedError)
export class DatabaseErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseErrorFilter.name);

  catch(error: QueryFailedError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const group = mysqlErrorGroup(error);

    if (!group) {
      this.logger.error(error.message, error.stack);
      response
        .status(HttpStatus.INTERNAL_SERVER_ERROR)
        .json({ statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' });
      return;
    }

    this.logger.warn(
      `${mysqlErrorCode(error)} reached the web layer; a repository should turn it into a domain error: ${error.message}`,
    );
    const { status, error: name, message } = responses[group];
    response.status(status).json({ statusCode: status, error: name, message });
  }
}
