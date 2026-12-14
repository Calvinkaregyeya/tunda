import { SetMetadata } from '@nestjs/common';
import { DomainEvent, EventClass } from './domain-event';

export const SUBSCRIBES_TO = Symbol('subscribes-to');

// Marks a method of a provider as a subscriber to one event. EventsModule finds
// it when the app starts and subscribes it to the bus.
//
// The method must take that event, so a handler for the wrong event is a
// compile error rather than a quiet undefined at runtime.
export function Subscribe<E extends DomainEvent>(event: EventClass<E>) {
  return (
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<(event: E) => unknown>,
  ): void => {
    SetMetadata(SUBSCRIBES_TO, event)(target, key, descriptor);
  };
}
