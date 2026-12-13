import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateShopDto {
  /** @example "Mama Rose's Kiosk" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;
}
