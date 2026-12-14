// An event says something has already happened in one module, so that other
// modules can react without the first one knowing they exist.
//
// Events live here, outside domain/, so the module that publishes an event and
// the modules that subscribe to it share only this folder, never each other.
//
// The event's class is its topic. There are no string names to keep in sync:
// you publish an instance and subscribe to the class.
export abstract class DomainEvent {
  readonly occurredAt = new Date();
}

// The class of an event, used as the key subscribers are filed under.
export type EventClass<E extends DomainEvent = DomainEvent> = abstract new (...args: any[]) => E;
