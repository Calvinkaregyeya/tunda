import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

// Adding someone to a shop creates a new user. A phone number that already
// belongs to a user is refused with 409.
export class AddShopUserDto {
  /** @example "+256772000002" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(25)
  phone: string;

  /** @example "Joseph Okello" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name: string;

  /** Their first password; they sign in with it. At least 8 characters. @example "joseph first pass" */
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
