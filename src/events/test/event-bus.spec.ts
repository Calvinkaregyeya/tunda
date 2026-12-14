// Stand in for typeorm-transactional's commit hook: the test decides when the
// "transaction" ends, and whether it commits or rolls back.
const mockTransaction: { end?: (rolledBack?: Error) => void } = {};
jest.mock('typeorm-transactional', () => ({
  runOnTransactionComplete: (callback: (rolledBack?: Error) => void) => {
    mockTransaction.end = callback;
  },
}));

import { Logger } from '@nestjs/common';
import { DomainEvent } from '../domain-event';
import { EventBus } from '../event-bus';

class SomethingHappened extends DomainEvent {
  constructor(readonly what: string) {
    super();
  }
}

class SomethingElseHappened extends DomainEvent {}

// Let pending promise callbacks and timers run.
const tick = () => new Promise((resolve) => setImmediate(resolve));

describe('EventBus', () => {
  let bus: EventBus;
  let logged: jest.SpyInstance;

  beforeEach(() => {
    bus = new EventBus();
    logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    delete mockTransaction.end;
  });

  afterEach(() => logged.mockRestore());

  describe('publish', () => {
    it('hands the event to every subscriber of its class, in the order they subscribed', async () => {
      const heard: string[] = [];
      bus.subscribe(SomethingHappened, (e) => void heard.push(`first:${e.what}`));
      bus.subscribe(SomethingHappened, (e) => void heard.push(`second:${e.what}`));
      bus.subscribe(SomethingElseHappened, () => void heard.push('other'));

      await bus.publish(new SomethingHappened('sold'));

      expect(heard).toEqual(['first:sold', 'second:sold']);
    });

    it('resolves only once every subscriber has finished', async () => {
      let finished = false;
      bus.subscribe(SomethingHappened, async () => {
        await tick();
        finished = true;
      });

      await bus.publish(new SomethingHappened('sold'));

      expect(finished).toBe(true);
    });

    it('stops delivering to a subscriber once it unsubscribes', async () => {
      const handler = jest.fn();
      const unsubscribe = bus.subscribe(SomethingHappened, handler);

      unsubscribe();
      await bus.publish(new SomethingHappened('sold'));

      expect(handler).not.toHaveBeenCalled();
      expect(bus.subscriberCount(SomethingHappened)).toBe(0);
    });

    it('keeps two event classes apart even when they have the same name', async () => {
      const eventCalled = (what: string) =>
        class Duplicate extends DomainEvent {
          readonly what = what;
        };
      const First = eventCalled('first');
      const Second = eventCalled('second');
      const handler = jest.fn();
      bus.subscribe(First, handler);

      await bus.publish(new Second());

      expect(handler).not.toHaveBeenCalled();
    });

    it('does nothing when no one has subscribed', async () => {
      await expect(bus.publish(new SomethingHappened('sold'))).resolves.toBeUndefined();
    });

    it('logs a failing subscriber and still runs the rest when errors are ignored', async () => {
      const second = jest.fn();
      bus.subscribe(
        SomethingHappened,
        () => {
          throw new Error('ledger is down');
        },
        'Ledger.onSomething',
      );
      bus.subscribe(SomethingHappened, second);

      await bus.publish(new SomethingHappened('sold'), { ignoreErrors: true });

      expect(second).toHaveBeenCalled();
      expect(logged).toHaveBeenCalledWith(
        'Ledger.onSomething failed on SomethingHappened: ledger is down',
        expect.any(String),
      );
    });

    it('throws the first failure and runs no more subscribers when errors are not ignored', async () => {
      const second = jest.fn();
      bus.subscribe(SomethingHappened, async () => {
        throw new Error('ledger is down');
      });
      bus.subscribe(SomethingHappened, second);

      await expect(
        bus.publish(new SomethingHappened('sold'), { ignoreErrors: false }),
      ).rejects.toThrow('ledger is down');
      expect(second).not.toHaveBeenCalled();
    });

    it('throws by default under test, so a broken subscriber is not just a log line', async () => {
      expect(process.env.NODE_ENV).toBe('test');
      bus.subscribe(SomethingHappened, () => {
        throw new Error('ledger is down');
      });

      await expect(bus.publish(new SomethingHappened('sold'))).rejects.toThrow('ledger is down');
    });
  });

  describe('publishInBackground', () => {
    it('never rejects: a failing subscriber is logged, even under test', async () => {
      bus.subscribe(SomethingHappened, () => {
        throw new Error('ledger is down');
      });

      await expect(bus.publishInBackground(new SomethingHappened('sold'))).resolves.toBeUndefined();
      expect(logged).toHaveBeenCalled();
    });
  });

  describe('publishAfterCommit', () => {
    it('publishes once the transaction commits, not before', async () => {
      const handler = jest.fn();
      bus.subscribe(SomethingHappened, handler);

      bus.publishAfterCommit(new SomethingHappened('sold'));
      await tick();
      expect(handler).not.toHaveBeenCalled();

      mockTransaction.end!(undefined);
      await bus.drain();
      expect(handler).toHaveBeenCalledWith(expect.objectContaining({ what: 'sold' }));
    });

    it('drops the event when the transaction rolls back', async () => {
      const handler = jest.fn();
      bus.subscribe(SomethingHappened, handler);

      bus.publishAfterCommit(new SomethingHappened('sold'));
      mockTransaction.end!(new Error('insufficient stock'));
      await bus.drain();

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('drain', () => {
    it('waits for a transaction that is still open to commit and its event to be delivered', async () => {
      const handler = jest.fn();
      bus.subscribe(SomethingHappened, handler);
      bus.publishAfterCommit(new SomethingHappened('sold'));

      let drained = false;
      const draining = bus.drain().then(() => (drained = true));
      await tick();
      expect(drained).toBe(false);

      mockTransaction.end!(undefined);
      await draining;
      expect(handler).toHaveBeenCalled();
    });

    it('waits for publishes that subscribers start in turn', async () => {
      const handler = jest.fn();
      bus.subscribe(SomethingHappened, () => {
        void bus.publishInBackground(new SomethingElseHappened());
      });
      bus.subscribe(SomethingElseHappened, async () => {
        await tick();
        handler();
      });

      void bus.publishInBackground(new SomethingHappened('sold'));
      await bus.drain();

      expect(handler).toHaveBeenCalled();
    });

    it('runs when the app shuts down', async () => {
      const handler = jest.fn();
      bus.subscribe(SomethingHappened, async () => {
        await tick();
        handler();
      });

      void bus.publishInBackground(new SomethingHappened('sold'));
      await bus.beforeApplicationShutdown();

      expect(handler).toHaveBeenCalled();
    });
  });

  it('counts the subscribers of each event', () => {
    bus.subscribe(SomethingHappened, () => undefined);
    bus.subscribe(SomethingHappened, () => undefined);

    expect(bus.subscriberCount(SomethingHappened)).toBe(2);
    expect(bus.subscriberCount(SomethingElseHappened)).toBe(0);
  });
});
