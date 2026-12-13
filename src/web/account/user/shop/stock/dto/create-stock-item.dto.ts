import { IsNotEmpty, IsNumber, IsPositive, IsString, MaxLength } from 'class-validator';

export class CreateStockItemDto {
  /** @example "SUGAR-1KG" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  sku: string;

  /** @example "Sugar 1kg" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name: string;

  /** @example 4500 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  sellingPrice: number;
}
