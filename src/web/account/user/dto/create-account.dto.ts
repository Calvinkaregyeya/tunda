import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateAccountDto {
  /** @example "Nakato Wholesale" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name: string;
}
