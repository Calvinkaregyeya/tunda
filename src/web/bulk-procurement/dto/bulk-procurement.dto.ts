import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class BulkProcurementRowDto {
  /** @example "RICE-5KG" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  sku: string;

  /** Needed only when the SKU is new to the shop. @example "Rice 5kg" */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name?: string;

  /** Needed only when the SKU is new to the shop. @example 28000 */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  sellingPrice?: number;

  /** @example 20 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  quantity: number;

  /** @example 24000 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitCost: number;
}

export class BulkProcurementDto {
  /** @example "Kampala Wholesalers" */
  @IsOptional()
  @IsString()
  @MaxLength(160)
  supplier?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => BulkProcurementRowDto)
  items: BulkProcurementRowDto[];
}
