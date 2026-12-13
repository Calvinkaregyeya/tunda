import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsNumber,
  IsPositive,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { SALE_TYPES, type SaleType } from '../../../../../../../model';

export class SaleItemDto {
  @IsUUID()
  stockItemId: string;

  /** @example 2 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  quantity: number;
}

export class CreateSaleDto {
  /**
   * paid: paid in full now. credit: pay later. quotation: a price quote that
   * doesn't touch stock.
   * @example "paid"
   */
  @IsIn(SALE_TYPES)
  type: SaleType;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items: SaleItemDto[];
}
