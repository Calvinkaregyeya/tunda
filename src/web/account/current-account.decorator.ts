import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AccountRequest, CurrentAccount as Account } from './account.guard';

// The account AccountGuard checked. Only use it on routes guarded by AccountGuard.
export const CurrentAccount = createParamDecorator(
  (_: unknown, context: ExecutionContext): Account =>
    context.switchToHttp().getRequest<AccountRequest>().account,
);
