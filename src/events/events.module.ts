import { Global, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { EventBus } from './event-bus';
import { EventSubscriberExplorer } from './event-subscriber.explorer';

// Imported once, by AppModule. Global, so any module can inject EventBus to
// publish, and any provider can subscribe with @Subscribe(), without importing
// this module or each other.
@Global()
@Module({
  imports: [DiscoveryModule],
  providers: [EventBus, EventSubscriberExplorer],
  exports: [EventBus],
})
export class EventsModule {}
