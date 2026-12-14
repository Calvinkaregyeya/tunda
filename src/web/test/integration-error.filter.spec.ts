import { ArgumentsHost } from '@nestjs/common';
import { InvalidSpreadsheetError } from '../../integrations/spreadsheet';
import { IntegrationErrorFilter } from '../integration-error.filter';

describe('IntegrationErrorFilter', () => {
  it('answers input from outside the app that it cannot use with 422, in the domain errors’ shape', () => {
    const response = { status: jest.fn(), json: jest.fn() };
    response.status.mockReturnValue(response);
    const host = { switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost;

    new IntegrationErrorFilter().catch(
      new InvalidSpreadsheetError('The first row needs these columns: unitCost'),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(422);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 422,
      error: 'InvalidSpreadsheetError',
      message: 'The first row needs these columns: unitCost',
    });
  });
});
