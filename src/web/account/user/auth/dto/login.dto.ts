import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  /** @example "+256772000001" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(25)
  phone: string;

  /** @example "correct horse battery" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}
