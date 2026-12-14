import { Module } from '@nestjs/common';
import { SpreadsheetReader } from './spreadsheet.reader';

// Reads uploaded spreadsheets. A module imports this when it takes a file.
@Module({
  providers: [SpreadsheetReader],
  exports: [SpreadsheetReader],
})
export class SpreadsheetModule {}
