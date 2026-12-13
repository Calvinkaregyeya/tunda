import { InvalidError } from '../../../../../../../domain.error';

export class BulkProcurementRowError extends InvalidError {
  constructor(row: number, reason: string) {
    super(`Row ${row}: ${reason}`);
  }
}
