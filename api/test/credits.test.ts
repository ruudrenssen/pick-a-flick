import { describe, expect, it } from 'vitest';
import { CAST_SIZE, toCredits } from '../src/tmdb/client.js';

describe('toCredits', () => {
  it('picks the director, writers and composers from the crew, once each', () => {
    const credits = toCredits({
      crew: [
        { name: 'Denis Villeneuve', job: 'Director' },
        { name: 'Denis Villeneuve', job: 'Screenplay' },
        { name: 'Jon Spaihts', job: 'Screenplay' },
        { name: 'Frank Herbert', job: 'Novel' },
        { name: 'Someone', job: 'Writer' },
        { name: 'Someone', job: 'Writer' },
        { name: 'Hans Zimmer', job: 'Original Music Composer' },
        { name: 'Greig Fraser', job: 'Director of Photography' },
      ],
    });
    expect(credits).toMatchObject({
      directors: ['Denis Villeneuve'],
      writers: ['Denis Villeneuve', 'Jon Spaihts', 'Frank Herbert', 'Someone'],
      music: ['Hans Zimmer'],
    });
  });

  it('keeps the top billed actors in billing order, with their role and portrait', () => {
    const cast = Array.from({ length: CAST_SIZE + 3 }, (_, i) => ({
      name: `Actor ${i}`,
      character: `Role ${i}`,
      profile_path: i === 1 ? null : `/a${i}.jpg`,
      order: CAST_SIZE + 2 - i,
    }));
    const credits = toCredits({ cast });
    expect(credits.cast).toHaveLength(CAST_SIZE);
    expect(credits.cast[0]).toEqual({
      name: `Actor ${CAST_SIZE + 2}`,
      character: `Role ${CAST_SIZE + 2}`,
      profileUrl: `https://image.tmdb.org/t/p/w185/a${CAST_SIZE + 2}.jpg`,
    });
    expect(credits.cast.at(-1)?.name).toBe('Actor 3');
  });

  it('is empty when TMDB sends no credits', () => {
    expect(toCredits(undefined)).toEqual({ directors: [], writers: [], music: [], cast: [] });
  });
});
