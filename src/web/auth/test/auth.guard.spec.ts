import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InvalidTokenError } from '../../../domain/account/user/auth/auth.errors';
import { AuthService } from '../../../domain/account/user/auth/auth.service';
import { AuthGuard } from '../auth.guard';

describe('AuthGuard', () => {
  const rose = { id: 'rose', phone: '+256772000001', accountId: null, accountRole: null };

  function setup(isPublic: boolean) {
    const authService = {
      verifyToken: jest.fn(async (token: string) => {
        if (token !== 'good-token') throw new InvalidTokenError();
        return rose;
      }),
    };
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(isPublic) };
    const guard = new AuthGuard(
      authService as unknown as AuthService,
      reflector as unknown as Reflector,
    );
    return { guard, authService };
  }

  function contextWith(authorization?: string) {
    const request: { user?: unknown; header: (name: string) => string | undefined } = {
      header: (name) => (name === 'authorization' ? authorization : undefined),
    };
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  }

  it('lets a @Public() route through without a token', async () => {
    const { guard, authService } = setup(true);
    await expect(guard.canActivate(contextWith().context)).resolves.toBe(true);
    expect(authService.verifyToken).not.toHaveBeenCalled();
  });

  it('puts the caller on the request when the token is good', async () => {
    const { guard } = setup(false);
    const { context, request } = contextWith('Bearer good-token');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(rose);
  });

  it('rejects a request without a bearer token', async () => {
    const { guard } = setup(false);
    await expect(guard.canActivate(contextWith().context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(guard.canActivate(contextWith('Basic abc').context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a bad token', async () => {
    const { guard } = setup(false);
    await expect(guard.canActivate(contextWith('Bearer forged').context)).rejects.toBeInstanceOf(
      InvalidTokenError,
    );
  });
});
