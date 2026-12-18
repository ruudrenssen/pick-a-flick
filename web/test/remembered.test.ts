import { describe, expect, it, vi } from 'vitest';
import { excludedIds, forgetAll, hasRemembered, remember } from '../src/session/remembered';

const DAY = 24 * 60 * 60 * 1000;
const KEY = 'pick-a-flick:remembered';

describe('remembered movies', () => {
  it('forgets an entry 183 days after it was added', () => {
    remember(7, 0);
    expect(excludedIds(183 * DAY - 1)).toEqual([7]);
    expect(excludedIds(183 * DAY)).toEqual([]);
    expect(hasRemembered(183 * DAY)).toBe(false);
  });

  it('resets the time when a movie is remembered again', () => {
    remember(7, 0);
    remember(7, 100 * DAY);
    expect(excludedIds(200 * DAY)).toEqual([7]);
  });

  it('keeps the 2000 newest', () => {
    const entries = Object.fromEntries(Array.from({ length: 2001 }, (_, i) => [String(i + 1), i]));
    localStorage.setItem(KEY, JSON.stringify(entries));
    const ids = excludedIds(5000);
    expect(ids).toHaveLength(2000);
    expect(ids).not.toContain(1);
    expect(ids).toContain(2001);
  });

  it('reads broken storage as empty', () => {
    localStorage.setItem(KEY, '{not json');
    expect(excludedIds()).toEqual([]);
    localStorage.setItem(KEY, '[1,2]');
    expect(excludedIds()).toEqual([]);
    remember(3);
    expect(excludedIds()).toEqual([3]);
  });

  it('works without storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() => remember(1)).not.toThrow();
    expect(excludedIds()).toEqual([]);
    expect(() => forgetAll()).not.toThrow();
    vi.restoreAllMocks();
  });

  it('forgets everything at once', () => {
    remember(1);
    remember(2);
    forgetAll();
    expect(hasRemembered()).toBe(false);
  });
});
