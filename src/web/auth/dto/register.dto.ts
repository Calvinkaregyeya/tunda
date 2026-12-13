import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  /** @example "rose@example.com" */
  @IsEmail()
  @MaxLength(254)
  email: string;

  /** @example "Rose Nakato" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name: string;

  /** At least 8 characters. @example "correct horse battery" */
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
