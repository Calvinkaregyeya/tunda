import { Injectable, OnModuleInit } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { EventClass } from './domain-event';
import { EventBus } from './event-bus';
import { SUBSCRIBES_TO } from './subscribe.decorator';

// Looks through every provider in the app for @Subscribe() methods and
// subscribes them to the bus, bound to their instance. Runs once, after every
// provider exists and before the app takes requests.
@Injectable()
export class EventSubscriberExplorer implements OnModuleInit {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
    private readonly bus: EventBus,
  ) {}

  onModuleInit(): void {
    for (const wrapper of this.discovery.getProviders()) {
      const instance: unknown = wrapper.instance;
      // Request-scoped providers have no single instance to subscribe.
      if (!instance || typeof instance !== 'object' || !wrapper.isDependencyTreeStatic()) continue;

      const prototype = Object.getPrototypeOf(instance) as Record<string, unknown>;
      for (const key of this.scanner.getAllMethodNames(prototype)) {
        const method = prototype[key];
        if (typeof method !== 'function') continue;
        const event = this.reflector.get<EventClass | undefined>(SUBSCRIBES_TO, method);
        if (!event) continue;
        this.bus.subscribe(
          event,
          (published) => method.call(instance, published),
          `${instance.constructor.name}.${key}`,
        );
      }
    }
  }
}
