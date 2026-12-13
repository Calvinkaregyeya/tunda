import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AccountRole } from '../../../model';
import { AccountGuard } from '../account.guard';

describe('AccountGuard', () => {
  const ACCOUNT = '0b8e7d6c-5a4f-4e3d-9c2b-1a0f9e8d7c6b';

  function check(
    user: { accountId: string | null; accountRole: AccountRole | null },
    requiredRoles?: AccountRole[],
  ) {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(requiredRoles) };
    const guard = new AccountGuard(reflector as unknown as Reflector);
    const request: Record<string, unknown> = { user };
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { run: () => guard.canActivate(context), request };
  }

  it('puts the account from the token on the request', () => {
    const { run, request } = check({ accountId: ACCOUNT, accountRole: 'member' });
    expect(run()).toBe(true);
    expect(request.account).toEqual({ id: ACCOUNT, role: 'member' });
  });

  it('needs a token that has chosen an account', () => {
    const { run, request } = check({ accountId: null, accountRole: null });
    expect(run).toThrow(ForbiddenException);
    expect(request.account).toBeUndefined();
  });

  it('keeps members out of owner-only routes', () => {
    expect(check({ accountId: ACCOUNT, accountRole: 'member' }, ['owner']).run).toThrow(
      ForbiddenException,
    );
    expect(check({ accountId: ACCOUNT, accountRole: 'owner' }, ['owner']).run()).toBe(true);
  });
});
