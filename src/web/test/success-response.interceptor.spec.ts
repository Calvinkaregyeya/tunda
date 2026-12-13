import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of } from 'rxjs';
import { ResponseMessage } from '../response-message.decorator';
import { SuccessResponseInterceptor } from '../success-response.interceptor';

describe('SuccessResponseInterceptor', () => {
  const interceptor = new SuccessResponseInterceptor(new Reflector());

  class Handlers {
    @ResponseMessage('Sale created')
    create() {}

    list() {}
  }

  const contextFor = (handler: () => void) =>
    ({ getHandler: () => handler }) as unknown as ExecutionContext;
  const returning = (value: unknown): CallHandler => ({ handle: () => of(value) });

  it("wraps the handler's result with the route's message", async () => {
    const result = await lastValueFrom(
      interceptor.intercept(contextFor(Handlers.prototype.create), returning({ id: 'sale-1' })),
    );
    expect(result).toEqual({ success: true, message: 'Sale created', data: { id: 'sale-1' } });
  });

  it('uses a default message when the route has none', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(contextFor(Handlers.prototype.list), returning([])),
    );
    expect(result).toEqual({ success: true, message: 'Operation successful', data: [] });
  });

  it('always includes data, as null when the handler returns nothing', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(contextFor(Handlers.prototype.list), returning(undefined)),
    );
    expect(result).toEqual({ success: true, message: 'Operation successful', data: null });
  });
});
