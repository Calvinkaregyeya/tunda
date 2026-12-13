import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import type { AccountRole } from '../../model';
import { ACCOUNT_ROLES_KEY } from './account-roles.decorator';

export interface CurrentAccount {
  id: string;
  role: AccountRole;
}

// What this guard needs from the caller AuthGuard put on the request. Spelled
// out here rather than imported, because the account is the root of the tree
// and depends on nothing below it.
export type AccountRequest = Request & {
  user?: { accountId: string | null; accountRole: AccountRole | null };
  account: CurrentAccount;
};

// Every route that works inside an account uses this guard, and ShopGuard runs
// it before its own check. It runs after the global AuthGuard.
//
// The account comes from the access token, as in osebo: POST
// /auth/select-account checked the caller is in the account and signed the
// account and their role into the token. This guard needs such a token,
// enforces @AccountRoles(...), and puts the account on the request.
@Injectable()
export class AccountGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AccountRequest>();
    const { accountId, accountRole } = request.user ?? {};
    if (!accountId || !accountRole) {
      throw new ForbiddenException('Choose an account first: POST /api/auth/select-account');
    }

    const roles = this.reflector.getAllAndOverride<AccountRole[] | undefined>(ACCOUNT_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles?.length && !roles.includes(accountRole)) {
      throw new ForbiddenException(`Only an account ${roles.join(' or ')} can do this`);
    }

    request.account = { id: accountId, role: accountRole };
    return true;
  }
}
