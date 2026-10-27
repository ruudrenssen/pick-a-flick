// The Session store against a real Redis (database 14, flushed between tests).
import { randomInt } from 'node:crypto';
import { Redis } from 'ioredis';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSession, type SessionState } from '../src/domain/session.js';
import { normalizeCode, SessionStore } from '../src/store/sessionStore.js';
import { movie } from './fakes.js';
import { redisUrl } from './redis.js';

// Codes are random; tests that need a collision pick the letters themselves.
vi.mock('node:crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:crypto')>();
  return { ...actual, randomInt: vi.fn(actual.randomInt) };
});
const pickLetter = vi.mocked(randomInt as (max: number) => number);

let redis: Redis;
let other: Redis;
let store: SessionStore;

beforeAll(() => {
  redis = new Redis(redisUrl(14));
  other = redis.duplicate();
});
beforeEach(async () => {
  await redis.flushdb();
  store = new SessionStore(redis, 100);
});
afterEach(async () => {
  pickLetter.mockReset();
  await store.close();
});
afterAll(() => {
  redis.disconnect();
  other.disconnect();
});

const build = (code: string): SessionState =>
  createSession({
    code,
    host: { id: 'host', nickname: 'Rudy', language: 'en-US', joinedAt: 0, token: 'tok' },
    settings: { region: 'NL', providers: [8], kidsMode: false, shuffle: false },
    movies: [movie(1), movie(2)],
    tmdbOffset: 2,
    tmdbExhausted: true,
    now: 0,
  });

describe('normalizeCode', () => {
  it('ignores case and surrounding spaces', () => {
    expect(normalizeCode(' abcd ')).toBe('ABCD');
  });
});

describe('create', () => {
  it('stores the Session under a four letter code without I or O, with its expiry', async () => {
    const state = await store.create(build);
    expect(state.code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(JSON.parse((await redis.get(`session:${state.code}`))!)).toEqual(state);
    expect(await redis.ttl(`session:${state.code}`)).toBeGreaterThan(90);
  });

  it('picks another code when the first one is taken', async () => {
    await redis.set('session:AAAA', 'taken');
    for (let i = 0; i < 4; i++) pickLetter.mockReturnValueOnce(0);
    for (let i = 0; i < 4; i++) pickLetter.mockReturnValueOnce(1);
    expect((await store.create(build)).code).toBe('BBBB');
    expect(await redis.get('session:AAAA')).toBe('taken');
  });

  it('gives up when every code it tries is taken', async () => {
    await redis.set('session:AAAA', 'taken');
    pickLetter.mockReturnValue(0);
    await expect(store.create(build)).rejects.toThrow(/free Session Code/);
  });
});

describe('get', () => {
  it('finds a Session by its code in any case', async () => {
    const { code } = await store.create(build);
    expect((await store.get(` ${code.toLowerCase()} `)).code).toBe(code);
  });

  it('says not found for an unknown or expired code', async () => {
    await expect(store.get('ZZZZ')).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('update', () => {
  it('saves the change and keeps the original expiry', async () => {
    const { code } = await store.create(build);
    await redis.expire(`session:${code}`, 50);
    const result = await store.update(code, (state) => {
      state.status = 'voting';
      return 'done';
    });
    expect(result).toBe('done');
    expect((await store.get(code)).status).toBe('voting');
    const ttl = await redis.ttl(`session:${code}`);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(50);
  });

  it('runs the change again when another write landed in between, losing neither', async () => {
    const { code } = await store.create(build);
    const mutate = vi.fn(async (state: SessionState) => {
      if (mutate.mock.calls.length === 1) {
        // Someone else joins while this change is being made.
        const theirs = { ...state, members: [...state.members, { ...state.members[0], id: 'sam', token: 'sam' }] };
        await other.set(`session:${code}`, JSON.stringify(theirs), 'KEEPTTL');
      }
      state.status = 'voting';
    });
    await store.update(code, mutate);
    expect(mutate).toHaveBeenCalledTimes(2);
    const saved = await store.get(code);
    expect(saved.status).toBe('voting');
    expect(saved.members.map((m) => m.id)).toEqual(['host', 'sam']);
  });

  it('gives up with a conflict when the Session keeps changing', async () => {
    const { code } = await store.create(build);
    const mutate = vi.fn(async (state: SessionState) => {
      await other.set(`session:${code}`, JSON.stringify({ ...state, createdAt: Math.random() }));
    });
    await expect(store.update(code, mutate)).rejects.toMatchObject({ code: 'conflict' });
    expect(mutate).toHaveBeenCalledTimes(10);
  });

  it('deletes the Session when asked to', async () => {
    const { code } = await store.create(build);
    await store.update(code, () => ({ deleteSession: true as const }));
    expect(await redis.exists(`session:${code}`)).toBe(0);
  });

  it('saves nothing when the change throws', async () => {
    const { code } = await store.create(build);
    await expect(
      store.update(code, (state) => {
        state.status = 'voting';
        throw new Error('rule broken');
      }),
    ).rejects.toThrow('rule broken');
    expect((await store.get(code)).status).toBe('lobby');
  });

  it('says not found for an unknown code, and keeps working after', async () => {
    await expect(store.update('ZZZZ', () => undefined)).rejects.toMatchObject({ code: 'not_found' });
    const { code } = await store.create(build);
    await expect(store.update(code, () => 'ok')).resolves.toBe('ok');
  });
});
