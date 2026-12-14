import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DomainEvent } from '../domain-event';
import { EventBus } from '../event-bus';
import { EventsModule } from '../events.module';
import { Subscribe } from '../subscribe.decorator';

class SomethingHappened extends DomainEvent {
  constructor(readonly what: string) {
    super();
  }
}

class SomethingElseHappened extends DomainEvent {}

@Injectable()
class Recorder {
  readonly heard: string[] = [];

  @Subscribe(SomethingHappened)
  onSomethingHappened(event: SomethingHappened): void {
    this.heard.push(event.what);
  }

  // Not decorated, so never subscribed.
  onSomethingElse(): void {
    this.heard.push('should not be called');
  }
}

describe('EventsModule', () => {
  async function boot() {
    const moduleRef = await Test.createTestingModule({
      imports: [EventsModule],
      providers: [Recorder],
    }).compile();
    await moduleRef.init();
    return { bus: moduleRef.get(EventBus), recorder: moduleRef.get(Recorder) };
  }

  it('subscribes every @Subscribe() method when the app starts, bound to its provider', async () => {
    const { bus, recorder } = await boot();

    await bus.publish(new SomethingHappened('sold'));
    await bus.publish(new SomethingElseHappened());

    expect(recorder.heard).toEqual(['sold']);
    expect(bus.subscriberCount(SomethingHappened)).toBe(1);
    expect(bus.subscriberCount(SomethingElseHappened)).toBe(0);
  });
});
