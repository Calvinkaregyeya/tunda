import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '../../domain/account/user/core/auth-user';
import type { AuthRequest } from './auth.guard';

// The signed-in caller, as AuthGuard read it from the access token.
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser =>
    context.switchToHttp().getRequest<AuthRequest>().user,
);
