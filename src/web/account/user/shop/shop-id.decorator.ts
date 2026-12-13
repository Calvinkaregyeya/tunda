import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { ShopRequest } from './shop.guard';

// The shop id ShopGuard checked. Only use it on routes guarded by ShopGuard.
export const ShopId = createParamDecorator(
  (_: unknown, context: ExecutionContext): string =>
    context.switchToHttp().getRequest<ShopRequest>().shopId,
);
