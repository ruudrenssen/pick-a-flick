import { EventEmitter } from 'node:events';
import type { Redis } from 'ioredis';
import type { SessionEvent } from '../domain/session.js';

const PREFIX = 'events:';

/**
 * Session events go through Redis pub/sub, so a member streaming from one API
 * instance hears about votes handled by another.
 */
export class EventBus {
  private readonly local = new EventEmitter();
  private ready?: Promise<unknown>;

  constructor(
    private readonly publisher: Redis,
    private readonly subscriber: Redis,
  ) {
    this.local.setMaxListeners(0);
    this.subscriber.on('pmessage', (_pattern, channel: string, message: string) => {
      this.local.emit(channel.slice(PREFIX.length), JSON.parse(message) as SessionEvent);
    });
  }

  async publish(code: string, events: SessionEvent[]): Promise<void> {
    for (const event of events) await this.publisher.publish(PREFIX + code, JSON.stringify(event));
  }

  async subscribe(code: string, listener: (event: SessionEvent) => void): Promise<() => void> {
    this.ready ??= this.subscriber.psubscribe(`${PREFIX}*`);
    await this.ready;
    this.local.on(code, listener);
    return () => this.local.off(code, listener);
  }
}
