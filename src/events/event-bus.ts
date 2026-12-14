import { BeforeApplicationShutdown, Injectable, Logger } from '@nestjs/common';
import Emittery from 'emittery';
import { runOnTransactionComplete } from 'typeorm-transactional';
import { DomainEvent, EventClass } from './domain-event';

export type EventHandler<E extends DomainEvent> = (event: E) => unknown;

export interface PublishOptions {
  // What to do when a subscriber throws. Ignored: log it and carry on with the
  // next subscriber. Not ignored: stop and throw it to the publisher.
  //
  // In production a broken subscriber must not fail the publisher, so the
  // default is to ignore. Under test that default would hide a real bug behind
  // a log line, so there the default is to throw. Pass a value to choose.
  ignoreErrors?: boolean;
}

// What goes through emittery for one publish: the event, and what to do if a
// subscriber throws.
interface Delivery {
  event: DomainEvent;
  ignoreErrors: boolean;
}

// In-process publish/subscribe. Publishers hand an event to the bus; the bus
// hands it to every subscriber of that event's class, one after another, in the
// order they subscribed. Neither side knows the other exists.
//
// emittery keeps the subscribers and delivers to them. The rest of the app
// never sees it: publishers and subscribers know only this class, @Subscribe()
// and the event classes.
//
// It's a design tool for keeping modules apart, not a message broker: events
// don't leave the process and aren't stored, so one lost to a crash stays lost.
// A system that can't lose them would write them to an outbox table in the same
// transaction and publish from there.
@Injectable()
export class EventBus implements BeforeApplicationShutdown {
  private readonly logger = new Logger(EventBus.name);
  private readonly emitter = new Emittery<Record<symbol, Delivery>>();
  // emittery names events with strings or symbols. Each event class gets a
  // symbol of its own, so two classes with the same name can't collide.
  private readonly topics = new Map<EventClass, symbol>();
  private readonly inFlight = new Set<Promise<void>>();

  // Returns a function that unsubscribes. Subscribers are filed under the exact
  // class: subscribing to a base class doesn't hear its subclasses.
  subscribe<E extends DomainEvent>(
    event: EventClass<E>,
    handler: EventHandler<E>,
    name = handler.name || 'anonymous',
  ): () => void {
    return this.emitter.on(this.topicOf(event), async ({ data }) => {
      try {
        await handler(data.event as E);
      } catch (error) {
        // emittery's emitSerial stops at the first listener that throws, which
        // is what not ignoring errors means. Ignoring them means catching here.
        if (!data.ignoreErrors) throw error;
        this.logger.error(
          `${name} failed on ${data.event.constructor.name}: ${messageOf(error)}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    });
  }

  // How many subscribers an event has.
  subscriberCount(event: EventClass): number {
    return this.emitter.listenerCount(this.topicOf(event));
  }

  // The default way to publish. When the promise settles, every subscriber has
  // finished.
  async publish(event: DomainEvent, options: PublishOptions = {}): Promise<void> {
    const ignoreErrors = options.ignoreErrors ?? process.env.NODE_ENV !== 'test';
    // emitSerial, not emit: one subscriber at a time, in the order they
    // subscribed, rather than all at once.
    await this.emitter.emitSerial(this.topicOf(event.constructor as EventClass), {
      event,
      ignoreErrors,
    });
  }

  // Publish without waiting. There's no caller left to throw to, so a failing
  // subscriber is always logged and the rest still run, under test too.
  // drain() waits for it.
  publishInBackground(event: DomainEvent): Promise<void> {
    return this.track(this.publish(event, { ignoreErrors: true }));
  }

  // For code inside @Transactional(): publish once the outermost transaction
  // commits, and drop the event if it rolls back. Subscribers then never hear
  // about something that didn't happen, and the transaction doesn't wait for
  // them. Throws if there's no transaction to wait for.
  publishAfterCommit(event: DomainEvent): void {
    let settle!: () => void;
    const delivered = new Promise<void>((resolve) => (settle = resolve));
    runOnTransactionComplete((rolledBack) => {
      if (rolledBack) settle();
      else void this.publish(event, { ignoreErrors: true }).then(settle, settle);
    });
    // Tracked from now, not from the commit, so drain() also waits for
    // transactions that are still open.
    this.track(delivered);
  }

  // Wait for every background publish to finish, including the ones that
  // subscribers start in turn. Tests call it before checking what subscribers
  // did; Nest calls it on shutdown so nothing in flight is cut off.
  async drain(): Promise<void> {
    while (this.inFlight.size > 0) await Promise.allSettled([...this.inFlight]);
  }

  beforeApplicationShutdown(): Promise<void> {
    return this.drain();
  }

  private topicOf(event: EventClass): symbol {
    let topic = this.topics.get(event);
    if (!topic) {
      topic = Symbol(event.name);
      this.topics.set(event, topic);
    }
    return topic;
  }

  private track(work: Promise<void>): Promise<void> {
    this.inFlight.add(work);
    const forget = () => void this.inFlight.delete(work);
    work.then(forget, forget);
    return work;
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
