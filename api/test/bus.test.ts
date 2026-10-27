// The event bus over a real Redis: two buses stand in for two API instances.
import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SessionEvent } from '../src/domain/session.js';
import { EventBus } from '../src/events/bus.js';
import { redisUrl } from './redis.js';

const connections: Redis[] = [];
let first: EventBus;
let second: EventBus;

function bus(): EventBus {
  const publisher = new Redis(redisUrl(13));
  const subscriber = publisher.duplicate();
  connections.push(publisher, subscriber);
  return new EventBus(publisher, subscriber);
}

beforeAll(() => {
  first = bus();
  second = bus();
});
afterAll(() => connections.forEach((c) => c.disconnect()));

/** Collects events for `code` and resolves once `count` have arrived. */
async function listen(on: EventBus, code: string, count: number) {
  const received: SessionEvent[] = [];
  let done!: () => void;
  const arrived = new Promise<void>((resolve) => (done = resolve));
  const unsubscribe = await on.subscribe(code, (event) => {
    received.push(event);
    if (received.length === count) done();
  });
  return { received, arrived, unsubscribe };
}

describe('EventBus', () => {
  it('delivers events published on one instance to listeners on another, in order', async () => {
    const { received, arrived, unsubscribe } = await listen(second, 'BUSA', 2);
    await first.publish('BUSA', [{ type: 'session_started' }, { type: 'pool_changed' }]);
    await arrived;
    expect(received).toEqual([{ type: 'session_started' }, { type: 'pool_changed' }]);
    unsubscribe();
  });

  it("only delivers a Session's own events", async () => {
    const other = await listen(second, 'BUSB', 1);
    const mine = await listen(second, 'BUSC', 1);
    await first.publish('BUSB', [{ type: 'exhausted' }]);
    await first.publish('BUSC', [{ type: 'match', movieId: 7 }]);
    await mine.arrived;
    await other.arrived;
    expect(mine.received).toEqual([{ type: 'match', movieId: 7 }]);
    expect(other.received).toEqual([{ type: 'exhausted' }]);
    other.unsubscribe();
    mine.unsubscribe();
  });

  it('stops delivering once unsubscribed', async () => {
    const gone = await listen(second, 'BUSD', 1);
    gone.unsubscribe();
    const still = await listen(second, 'BUSD', 1);
    await first.publish('BUSD', [{ type: 'member_left', memberId: 'm1' }]);
    await still.arrived;
    expect(gone.received).toEqual([]);
    still.unsubscribe();
  });
});
