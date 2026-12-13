import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  /** @example "rose@example.com" */
  @IsEmail()
  email: string;

  /** @example "correct horse battery" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}
