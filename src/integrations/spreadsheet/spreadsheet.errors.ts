import { IntegrationError } from '../integration.error';

// The file isn't a spreadsheet the reader can use: the wrong format, a missing
// column, or a cell that doesn't hold what its column needs.
export class InvalidSpreadsheetError extends IntegrationError {}
