import { describe, expect, it } from 'vitest';
import {
  addMember,
  castVote,
  closestResult,
  createSession,
  currentTurn,
  findMemberByToken,
  loadMoreMovies,
  poolSize,
  MAX_MEMBERS,
  removeMember,
  setLanguage,
  start,
  type Member,
  type SessionState,
} from '../src/domain/session.js';
import { movie } from './fakes.js';

const settings = { region: 'NL', providers: [8], kidsMode: false, shuffle: false };

function member(id: string, joinedAt = 0): Member {
  return { id, nickname: id, language: 'en-US', joinedAt, token: `token-${id}` };
}

function lobby(): SessionState {
  return createSession({
    code: 'ABCD',
    host: member('host'),
    settings,
    movies: [movie(1), movie(2)],
    tmdbOffset: 2,
    tmdbExhausted: true,
    now: 0,
  });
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

  it(`holds at most ${MAX_MEMBERS} Members`, () => {
    const state = lobby();
    for (let i = 1; i < MAX_MEMBERS; i++) addMember(state, member(`m${i}`));
    expect(() => addMember(state, member('one-too-many'))).toThrow(/at most 20/);
  });

  it('announces who joined', () => {
    expect(addMember(lobby(), member('sam'))).toEqual([{ type: 'member_joined', memberId: 'sam', nickname: 'sam' }]);
  });

  it('starts only once', () => {
    const state = lobby();
    expect(start(state, 'host')).toEqual([{ type: 'session_started' }]);
    expect(() => start(state, 'host')).toThrow(/already started/);
  });

  it('has no movie to hand out before the start', () => {
    expect(() => currentTurn(lobby(), 'host')).toThrow(/not started/);
  });

  it('keeps each movie once when TMDB repeats one', () => {
    const state = createSession({
      code: 'ABCD',
      host: member('host'),
      settings,
      movies: [movie(1), movie(1), movie(2)],
      tmdbOffset: 3,
      tmdbExhausted: true,
      now: 0,
    });
    expect(state.fresh).toEqual([1, 2]);
  });

  it('refuses to create a Session without movies', () => {
    expect(() =>
      createSession({ code: 'ABCD', host: member('h'), settings, movies: [], tmdbOffset: 0, tmdbExhausted: true, now: 0 }),
    ).toThrow(/No movies/);
  });
});

describe('members', () => {
  it('finds a Member by token, and only in their own Session', () => {
    const state = lobby();
    expect(findMemberByToken(state, 'token-host').id).toBe('host');
    expect(() => findMemberByToken(state, 'token-stranger')).toThrow(expect.objectContaining({ code: 'unauthorized' }));
  });

  it("changes one Member's language", () => {
    const state = lobby();
    addMember(state, member('sam'));
    setLanguage(state, 'sam', 'nl-NL');
    expect(state.members.map((m) => m.language)).toEqual(['en-US', 'nl-NL']);
    expect(() => setLanguage(state, 'ghost', 'nl-NL')).toThrow(expect.objectContaining({ code: 'not_found' }));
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
  it('empties the pool when the last movie is declined', () => {
    const state = setup(['solo'], 1);
    turn(state, 'solo');
    expect(castVote(state, 'solo', 1, 'decline', 1)).toEqual([{ type: 'exhausted' }]);
    expect(turn(state, 'solo')).toBe('exhausted');
  });

  it('does not count as exhausted while someone still holds a movie', () => {
    const state = setup(['a', 'b'], 2);
    turn(state, 'a'); // 1
    turn(state, 'b'); // 2
    expect(castVote(state, 'a', 1, 'decline', 1)).toEqual([]);
    expect(state.status).toBe('voting');
  });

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

  it('passes the movie on with a pool_changed event', () => {
    const state = setup(['a', 'b']);
    turn(state, 'a');
    expect(castVote(state, 'a', 1, 'approve', 1)).toEqual([{ type: 'pool_changed' }]);
  });

  it('accepts no votes after the Match', () => {
    const state = setup(['solo']);
    turn(state, 'solo');
    castVote(state, 'solo', 1, 'approve', 1);
    expect(() => castVote(state, 'solo', 2, 'approve', 2)).toThrow(/not open for voting/);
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

  it('only loads more once the pool is empty', () => {
    const state = setup(['a']);
    expect(() => loadMoreMovies(state, 'a', { movies: [movie(9)], tmdbOffset: 9, tmdbExhausted: true })).toThrow(
      /once the Movie Pool is empty/,
    );
  });

  it('refuses a batch with only movies the Session already has', () => {
    const state = exhaust();
    expect(() => loadMoreMovies(state, 'a', { movies: [movie(1), movie(2)], tmdbOffset: 4, tmdbExhausted: true })).toThrow(
      /no more movies/,
    );
  });

  it('has no Closest Result when nobody approved anything', () => {
    const state = setup(['solo'], 1);
    turn(state, 'solo');
    castVote(state, 'solo', 1, 'decline', 1);
    expect(closestResult(state)).toBeNull();
  });

  it('gives the Closest Result to the movie with the most Approves', () => {
    const state = setup(['a', 'b', 'c'], 3);
    turn(state, 'a'); // 1
    castVote(state, 'a', 1, 'approve', 1);
    turn(state, 'b'); // 1
    castVote(state, 'b', 1, 'approve', 2);
    turn(state, 'c'); // 1
    castVote(state, 'c', 1, 'decline', 3);
    turn(state, 'a'); // 2
    castVote(state, 'a', 2, 'approve', 4);
    expect(closestResult(state)).toEqual({ movie: movie(1), approvals: 2 });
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

  it('puts an approved movie the leaver was holding back ahead of fresh ones', () => {
    const state = setup(['a', 'b', 'c']);
    turn(state, 'a'); // 1
    castVote(state, 'a', 1, 'approve', 1);
    turn(state, 'b'); // 1, approved by a
    removeMember(state, 'b');
    expect(turn(state, 'c')).toBe(1);
  });

  it('tells the others the pool changed, and keeps the Host when a guest leaves', () => {
    const state = setup(['a', 'b', 'c']);
    expect(removeMember(state, 'c')).toEqual([{ type: 'member_left', memberId: 'c' }, { type: 'pool_changed' }]);
    expect(state.hostId).toBe('a');
  });

  it('only says who left while still in the lobby', () => {
    const state = lobby();
    addMember(state, member('sam'));
    expect(removeMember(state, 'sam')).toEqual([{ type: 'member_left', memberId: 'sam' }]);
  });

  it('rejects someone who is not a Member', () => {
    expect(() => removeMember(setup(['a']), 'ghost')).toThrow(/Not a Member/);
  });

  it('reports an empty Session when the last Member leaves', () => {
    expect(removeMember(setup(['a']), 'a')).toBe('empty');
  });
});

describe('excluded movies', () => {
  function withExcluded(movieIds: number[], excluded: number[], tmdbExhausted = false): SessionState {
    return createSession({
      code: 'ABCD',
      host: member('host'),
      settings,
      movies: movieIds.map(movie),
      tmdbOffset: movieIds.length,
      tmdbExhausted,
      now: 0,
      excluded,
    });
  }

  it('never hands out movies the Host excluded', () => {
    const state = withExcluded([1, 2, 3], [2]);
    start(state, 'host');
    expect(turn(state, 'host')).toBe(1);
    castVote(state, 'host', 1, 'decline', 1);
    expect(turn(state, 'host')).toBe(3);
    castVote(state, 'host', 3, 'decline', 2);
    expect(state.status).toBe('exhausted');
  });

  it("takes a joining member's excluded movies out of the pool for everyone", () => {
    const state = withExcluded([1, 2, 3], []);
    addMember(state, member('guest', 1), [1, 1, 99]);
    expect(state.fresh).toEqual([2, 3]);
    expect([...state.excluded!].sort((a, b) => a - b)).toEqual([1, 99]);
  });

  it('skips excluded movies when loading more', () => {
    const state = withExcluded([1], [4]);
    start(state, 'host');
    turn(state, 'host');
    castVote(state, 'host', 1, 'decline', 1);
    loadMoreMovies(state, 'host', { movies: [movie(4), movie(5)], tmdbOffset: 3, tmdbExhausted: false });
    expect(state.fresh).toEqual([5]);
  });

  it('goes straight to exhausted at the start when every movie is excluded', () => {
    const state = withExcluded([1], [1]);
    expect(start(state, 'host')).toContainEqual({ type: 'exhausted' });
    expect(state.status).toBe('exhausted');
  });

  it('still works on a Session stored before movies could be excluded', () => {
    const state = withExcluded([1], []);
    delete state.excluded;
    addMember(state, member('guest', 1));
    start(state, 'host');
    castVote(state, 'host', turn(state, 'host') as number, 'decline', 1);
    expect(state.status).toBe('exhausted');
    loadMoreMovies(state, 'host', { movies: [movie(2)], tmdbOffset: 2, tmdbExhausted: false });
    expect(state.fresh).toEqual([2]);
  });

  it('counts each movie in the pool once', () => {
    const state = setup(['host', 'guest'], 4);
    castVote(state, 'host', turn(state, 'host') as number, 'approve', 1);
    turn(state, 'guest');
    expect(poolSize(state)).toBe(4);
  });
});
