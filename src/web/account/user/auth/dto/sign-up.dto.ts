import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class SignUpDto {
  /** International format; spaces and dashes are fine. @example "+256 772 000001" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(25)
  phone: string;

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

  /** The business: signing up opens an account for it, which you own. @example "Nakato Traders" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  accountName: string;
}
