import { SetMetadata } from '@nestjs/common';
import type { AccountRole } from '../../model';

export const ACCOUNT_ROLES_KEY = 'accountRoles';

// Limits a route to callers with one of these roles in the current account.
// AccountGuard enforces it. Without it, any member of the account may call.
export const AccountRoles = (...roles: AccountRole[]) => SetMetadata(ACCOUNT_ROLES_KEY, roles);
