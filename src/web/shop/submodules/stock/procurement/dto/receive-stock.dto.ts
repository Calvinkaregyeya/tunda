import {
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class ReceiveStockDto {
  @IsUUID()
  stockItemId: string;

  /** @example 50 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  quantity: number;

  /** @example 3800 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitCost: number;

  /** @example "Kakira Sugar" */
  @IsOptional()
  @IsString()
  @MaxLength(160)
  supplier?: string;
}
