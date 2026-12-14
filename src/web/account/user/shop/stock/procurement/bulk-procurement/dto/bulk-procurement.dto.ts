import { IsOptional, IsString, MaxLength } from 'class-validator';

// The form fields that come with the delivery file.
export class BulkProcurementDto {
  /** @example "Kampala Wholesalers" */
  @IsOptional()
  @IsString()
  @MaxLength(160)
  supplier?: string;
}
