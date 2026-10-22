import { describe, expect, it } from 'vitest';
import {
  addMember,
  castVote,
  closestResult,
  createSession,
  currentTurn,
  loadMoreMovies,
  removeMember,
  start,
  type Member,
  type SessionState,
} from '../src/domain/session.js';
import { movie } from './fakes.js';

const settings = { region: 'NL', providers: [8], kidsMode: false, shuffle: false };

function member(id: string, joinedAt = 0): Member {
  return { id, nickname: id, language: 'en-US', joinedAt, token: `token-${id}` };
}

function setup(memberIds: string[], movieCount = 5): SessionState {
  const [host, ...others] = memberIds;
  const state = createSession({
    code: 'ABCD',
    host: member(host),
    settings,
    movies: Array.from({ length: movieCount }, (_, i) => movie(i + 1)),
    tmdbOffset: movieCount,
    tmdbExhausted: false,
    now: 0,
  });
  others.forEach((id, i) => addMember(state, member(id, i + 1)));
  start(state, host);
  return state;
}

function turn(state: SessionState, memberId: string): number | string {
  const t = currentTurn(state, memberId);
  return t.kind === 'movie' ? t.movie.id : t.kind;
}

describe('lobby', () => {
  it('rejects joining after the Host starts', () => {
    const state = setup(['host']);
    expect(() => addMember(state, member('late'))).toThrow(/already started/);
  });

  it('rejects a nickname that is already taken', () => {
    const state = createSession({
      code: 'ABCD',
      host: member('Rudy'),
      settings,
      movies: [movie(1)],
      tmdbOffset: 1,
      tmdbExhausted: true,
      now: 0,
    });
    expect(() => addMember(state, { ...member('x'), nickname: 'rudy' })).toThrow(/taken/);
  });

  it('only lets the Host start', () => {
    const state = createSession({
      code: 'ABCD',
      host: member('host'),
      settings,
      movies: [movie(1)],
      tmdbOffset: 1,
      tmdbExhausted: true,
      now: 0,
    });
    addMember(state, member('guest'));
    expect(() => start(state, 'guest')).toThrow(/Only the Host/);
  });

  it('refuses to create a Session without movies', () => {
    expect(() =>
      createSession({ code: 'ABCD', host: member('h'), settings, movies: [], tmdbOffset: 0, tmdbExhausted: true, now: 0 }),
    ).toThrow(/No movies/);
  });
});

describe('handing out movies', () => {
  it('gives every Member a different movie, in Movie Pool order', () => {
    const state = setup(['a', 'b', 'c']);
    expect([turn(state, 'a'), turn(state, 'b'), turn(state, 'c')]).toEqual([1, 2, 3]);
  });

  it('keeps returning the same movie until you vote', () => {
    const state = setup(['a', 'b']);
    expect(turn(state, 'a')).toBe(1);
    expect(turn(state, 'a')).toBe(1);
  });

  it('only accepts a vote on your current movie', () => {
    const state = setup(['a', 'b']);
    turn(state, 'a');
    expect(() => castVote(state, 'a', 2, 'approve', 1)).toThrow(/current movie/);
  });
});

describe('Decline', () => {
  it('removes the movie for everyone', () => {
    const state = setup(['a', 'b'], 2);
    turn(state, 'a'); // 1
    castVote(state, 'a', 1, 'decline', 1);
    expect(turn(state, 'b')).toBe(2);
    expect(turn(state, 'a')).toBe('waiting');
  });
});

describe('Approve', () => {
  it('passes the movie to the next Member who asks, ahead of fresh movies', () => {
    const state = setup(['a', 'b', 'c']);
    turn(state, 'a'); // 1
    castVote(state, 'a', 1, 'approve', 1);
    expect(turn(state, 'b')).toBe(1);
    // One Member at a time: c gets a fresh movie while b holds movie 1.
    expect(turn(state, 'c')).toBe(2);
  });

  it('never offers a movie back to someone who already approved it', () => {
    const state = setup(['a', 'b'], 1);
    turn(state, 'a');
    castVote(state, 'a', 1, 'approve', 1);
    expect(turn(state, 'a')).toBe('waiting');
  });

  it('serves waiting approved movies oldest first', () => {
    const state = setup(['a', 'b', 'c']);
    turn(state, 'a'); // 1
    turn(state, 'b'); // 2
    castVote(state, 'b', 2, 'approve', 1);
    castVote(state, 'a', 1, 'approve', 2);
    expect(turn(state, 'c')).toBe(2);
  });

  it('is a Match once every Member approved', () => {
    const state = setup(['a', 'b', 'c']);
    turn(state, 'a');
    castVote(state, 'a', 1, 'approve', 1);
    turn(state, 'b');
    castVote(state, 'b', 1, 'approve', 2);
    turn(state, 'c');
    const events = castVote(state, 'c', 1, 'approve', 3);
    expect(events).toEqual([{ type: 'match', movieId: 1 }]);
    expect(state.status).toBe('matched');
    expect(currentTurn(state, 'a')).toMatchObject({ kind: 'matched', movie: { id: 1 } });
  });

  it('a lone Member matches on their first Approve', () => {
    const state = setup(['solo']);
    turn(state, 'solo');
    castVote(state, 'solo', 1, 'approve', 1);
    expect(state.matchId).toBe(1);
  });
});

describe('running out of movies', () => {
  function exhaust(): SessionState {
    const state = setup(['a', 'b'], 2);
    turn(state, 'a'); // 1
    turn(state, 'b'); // 2
    castVote(state, 'a', 1, 'approve', 10);
    castVote(state, 'b', 2, 'approve', 20);
    turn(state, 'a'); // 2
    turn(state, 'b'); // 1
    castVote(state, 'a', 2, 'decline', 30);
    castVote(state, 'b', 1, 'decline', 40);
    return state;
  }

  it('becomes exhausted when nothing is left', () => {
    expect(exhaust().status).toBe('exhausted');
  });

  it('Closest Result counts declined movies and breaks ties by who got there first', () => {
    expect(closestResult(exhaust())).toEqual({ movie: movie(1), approvals: 1 });
  });

  it('lets only the Host load more movies', () => {
    const state = exhaust();
    const batch = { movies: [movie(3)], tmdbOffset: 3, tmdbExhausted: true };
    expect(() => loadMoreMovies(state, 'b', batch)).toThrow(/Only the Host/);
    loadMoreMovies(state, 'a', batch);
    expect(state.status).toBe('voting');
    expect(turn(state, 'b')).toBe(3);
  });
});

describe('leaving', () => {
  it('hands the Host role to the longest-present Member', () => {
    const state = setup(['a', 'b', 'c']);
    const events = removeMember(state, 'a');
    expect(state.hostId).toBe('b');
    expect(events).toContainEqual({ type: 'host_changed', hostId: 'b' });
  });

  it('puts the movie the leaver was holding back in the pool', () => {
    const state = setup(['a', 'b', 'c']);
    turn(state, 'a'); // 1
    removeMember(state, 'a');
    expect(turn(state, 'b')).toBe(1);
  });

  it('matches when the leaver was the only one who had not approved', () => {
    const state = setup(['a', 'b', 'c']);
    turn(state, 'a');
    castVote(state, 'a', 1, 'approve', 1);
    turn(state, 'b');
    castVote(state, 'b', 1, 'approve', 2);
    const events = removeMember(state, 'c');
    expect(events).toContainEqual({ type: 'match', movieId: 1 });
  });

  it('reports an empty Session when the last Member leaves', () => {
    expect(removeMember(setup(['a']), 'a')).toBe('empty');
  });
});
