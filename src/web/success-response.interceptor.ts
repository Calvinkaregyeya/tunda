import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { RESPONSE_MESSAGE } from './response-message.decorator';

export interface SuccessResponse<T> {
  success: true;
  message: string;
  data: T | null;
}

const DEFAULT_MESSAGE = 'Operation successful';

// Applied to every route (see app.module.ts). Wraps whatever a handler returns
// in one envelope, so every successful response has the same shape:
//
//   { "success": true, "message": "Sale created", "data": { ... } }
//
// Errors don't come through here: they go to the exception filters.
@Injectable()
export class SuccessResponseInterceptor<T> implements NestInterceptor<T, SuccessResponse<T>> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<SuccessResponse<T>> {
    const message =
      this.reflector.get<string | undefined>(RESPONSE_MESSAGE, context.getHandler()) ??
      DEFAULT_MESSAGE;

    return next.handle().pipe(
      map((data) => ({ success: true as const, message, data: data ?? null })),
    );
  }
}
