import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { IntegrationError } from '../integrations/integration.error';

// Turns errors from the integrations layer into HTTP responses, in the same
// shape as DomainErrorFilter's. Every integration error so far is something the
// caller sent that the app can't use, like a spreadsheet with a column missing,
// so every one is a 422.
@Catch(IntegrationError)
export class IntegrationErrorFilter implements ExceptionFilter {
  catch(error: IntegrationError, host: ArgumentsHost) {
    const status = HttpStatus.UNPROCESSABLE_ENTITY;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({ statusCode: status, error: error.name, message: error.message });
  }
}
