import { IsUUID } from 'class-validator';

export class SelectAccountDto {
  /** One of the accounts login listed. */
  @IsUUID()
  accountId: string;
}
