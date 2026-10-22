import { randomInt } from 'node:crypto';
import type { Redis } from 'ioredis';
import { DomainError } from '../domain/errors.js';
import type { SessionState } from '../domain/session.js';

export const SESSION_TTL_SECONDS = 12 * 60 * 60;

// No I or O, so codes can't be confused with 1 and 0 when read aloud.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_CODE_ATTEMPTS = 20;
const MAX_UPDATE_ATTEMPTS = 10;

const key = (code: string) => `session:${code}`;

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Each Session is one JSON document in Redis, expiring 12 hours after it was
 * created. Updates use WATCH/MULTI so concurrent votes never overwrite each other.
 * WATCH belongs to a connection, so every update leases a connection of its own.
 */
export class SessionStore {
  private readonly idle: Redis[] = [];

  constructor(
    private readonly redis: Redis,
    private readonly ttlSeconds = SESSION_TTL_SECONDS,
  ) {}

  async create(build: (code: string) => SessionState): Promise<SessionState> {
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      const code = randomCode();
      const state = build(code);
      const ok = await this.redis.set(key(code), JSON.stringify(state), 'EX', this.ttlSeconds, 'NX');
      if (ok === 'OK') return state;
    }
    throw new Error('Could not find a free Session Code');
  }

  async get(code: string): Promise<SessionState> {
    const raw = await this.redis.get(key(normalizeCode(code)));
    if (!raw) throw new DomainError('not_found', 'Session not found or expired');
    return JSON.parse(raw) as SessionState;
  }

  /**
   * Loads the Session, lets `mutate` change it, and saves it atomically.
   * Retries when another request changed the Session in between. If `mutate`
   * returns `{ deleteSession: true }`, the Session is removed instead.
   */
  async update<T>(code: string, mutate: (state: SessionState) => T | Promise<T>): Promise<T> {
    const k = key(normalizeCode(code));
    const conn = this.idle.pop() ?? this.redis.duplicate();
    try {
      for (let attempt = 0; attempt < MAX_UPDATE_ATTEMPTS; attempt++) {
        await conn.watch(k);
        const raw = await conn.get(k);
        if (!raw) throw new DomainError('not_found', 'Session not found or expired');
        const state = JSON.parse(raw) as SessionState;
        const result = await mutate(state);
        const tx = conn.multi();
        if (isDeletion(result)) tx.del(k);
        else tx.set(k, JSON.stringify(state), 'KEEPTTL');
        if ((await tx.exec()) !== null) return result;
      }
      throw new DomainError('conflict', 'The Session is busy, please retry');
    } finally {
      await conn.unwatch();
      this.idle.push(conn);
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.idle.splice(0).map((conn) => conn.quit()));
  }
}

export interface Deletion {
  deleteSession: true;
}

function isDeletion(value: unknown): value is Deletion {
  return typeof value === 'object' && value !== null && (value as Deletion).deleteSession === true;
}

function randomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}
