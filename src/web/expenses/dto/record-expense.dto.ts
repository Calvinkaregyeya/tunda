import { IsNotEmpty, IsNumber, IsPositive, IsString, MaxLength } from 'class-validator';

export class RecordExpenseDto {
  /** @example "Boda boda delivery" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  description: string;

  /** @example 5000 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;
}
