import { IsEmail, MaxLength } from 'class-validator';

export class AddShopOwnerDto {
  /** The email the new owner registered with. @example "joseph@example.com" */
  @IsEmail()
  @MaxLength(254)
  email: string;
}
