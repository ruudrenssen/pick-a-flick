// Pure Session rules. Every function mutates the SessionState it is given and
// returns the events it caused; persistence and transport live elsewhere.
// Vocabulary follows CONTEXT.md at the repo root.

import { DomainError } from './errors.js';

export const MAX_MEMBERS = 20;

export type SessionStatus = 'lobby' | 'voting' | 'exhausted' | 'matched';
export type Vote = 'approve' | 'decline';

export interface Settings {
  region: string;
  providers: number[];
  kidsMode: boolean;
  shuffle: boolean;
}

/** A streaming service, as TMDB names it. */
export interface Provider {
  id: number;
  name: string;
  logoUrl: string | null;
}

export interface Movie {
  id: number;
  title: string;
  overview: string;
  releaseDate: string | null;
  posterUrl: string | null;
  voteAverage: number;
  /**
   * The Session's streaming services this movie streams on by subscription in
   * the Session's region, checked shortly before it is handed out. Missing
   * until then; never empty, since a movie on none of them leaves the pool.
   */
  services?: Provider[];
}

export interface Member {
  id: string;
  nickname: string;
  /** The language this Member reads movie titles and overviews in, such as `nl-NL`. */
  language: string;
  joinedAt: number;
  token: string;
}

export interface Approval {
  memberId: string;
  at: number;
}

export interface VoteRecord {
  approvals: Approval[];
  declinedBy: string | null;
}

export interface SessionState {
  code: string;
  createdAt: number;
  status: SessionStatus;
  settings: Settings;
  hostId: string;
  /** Ordered by joinedAt, so members[0] is always the longest-present Member. */
  members: Member[];
  movies: Record<string, Movie>;
  /** Movies nobody has seen yet, in Movie Pool order. */
  fresh: number[];
  /** Approved movies waiting for their next Member, oldest Approve first. */
  forwarded: number[];
  /** The movie each Member is currently voting on. */
  holding: Record<string, number>;
  votes: Record<string, VoteRecord>;
  matchId: number | null;
  /** How far into TMDB's result list the Movie Pool has been loaded. */
  tmdbOffset: number;
  tmdbExhausted: boolean;
  /**
   * Movies that Members declined or matched in earlier Sessions, sent by their
   * devices. They never enter the Movie Pool. Missing on Sessions stored
   * before this existed.
   */
  excluded?: number[];
}

export type SessionEvent =
  | { type: 'member_joined'; memberId: string; nickname: string }
  | { type: 'member_left'; memberId: string }
  | { type: 'host_changed'; hostId: string }
  | { type: 'session_started' }
  | { type: 'pool_changed' }
  | { type: 'movies_loaded'; count: number }
  | { type: 'exhausted' }
  | { type: 'match'; movieId: number };

export type Turn =
  | { kind: 'movie'; movie: Movie }
  | { kind: 'waiting' }
  | { kind: 'exhausted' }
  | { kind: 'matched'; movie: Movie };

export function createSession(input: {
  code: string;
  host: Member;
  settings: Settings;
  movies: Movie[];
  tmdbOffset: number;
  tmdbExhausted: boolean;
  now: number;
  excluded?: number[];
}): SessionState {
  if (input.movies.length === 0) {
    throw new DomainError('unprocessable', 'No movies match these Session Settings');
  }
  const state: SessionState = {
    code: input.code,
    createdAt: input.now,
    status: 'lobby',
    settings: input.settings,
    hostId: input.host.id,
    members: [input.host],
    movies: {},
    fresh: [],
    forwarded: [],
    holding: {},
    votes: {},
    matchId: null,
    tmdbOffset: input.tmdbOffset,
    tmdbExhausted: input.tmdbExhausted,
    excluded: [...new Set(input.excluded ?? [])],
  };
  appendMovies(state, input.movies);
  return state;
}

export function findMemberByToken(state: SessionState, token: string): Member {
  const member = state.members.find((m) => m.token === token);
  if (!member) throw new DomainError('unauthorized', 'Unknown member token for this Session');
  return member;
}

export function addMember(state: SessionState, member: Member, excluded: number[] = []): SessionEvent[] {
  if (state.status !== 'lobby') {
    throw new DomainError('conflict', 'This Session has already started');
  }
  if (state.members.length >= MAX_MEMBERS) {
    throw new DomainError('conflict', `A Session holds at most ${MAX_MEMBERS} Members`);
  }
  const taken = state.members.some(
    (m) => m.nickname.toLowerCase() === member.nickname.toLowerCase(),
  );
  if (taken) throw new DomainError('conflict', 'That nickname is already taken');

  state.members.push(member);
  exclude(state, excluded);
  return [{ type: 'member_joined', memberId: member.id, nickname: member.nickname }];
}

/** Returns the events, or 'empty' when the last Member left and the Session should go. */
export function removeMember(state: SessionState, memberId: string): SessionEvent[] | 'empty' {
  const index = state.members.findIndex((m) => m.id === memberId);
  if (index === -1) throw new DomainError('not_found', 'Not a Member of this Session');

  state.members.splice(index, 1);
  if (state.members.length === 0) return 'empty';

  const events: SessionEvent[] = [{ type: 'member_left', memberId }];
  if (state.hostId === memberId) {
    state.hostId = state.members[0].id;
    events.push({ type: 'host_changed', hostId: state.hostId });
  }

  const held = state.holding[memberId];
  if (held !== undefined) {
    delete state.holding[memberId];
    // Put it back where it came from: approved movies keep their place ahead of fresh ones.
    if (approvalsOf(state, held).length > 0) state.forwarded.unshift(held);
    else state.fresh.unshift(held);
  }

  if (state.status === 'voting') {
    // The leaver may have been the only one standing between a movie and a Match.
    const matchId = findUnanimous(state);
    if (matchId !== null) events.push(...declareMatch(state, matchId));
    else events.push({ type: 'pool_changed' }, ...checkExhausted(state));
  }
  return events;
}

export function setLanguage(state: SessionState, memberId: string, language: string): void {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) throw new DomainError('not_found', 'Not a Member of this Session');
  member.language = language;
}

export function start(state: SessionState, memberId: string): SessionEvent[] {
  requireHost(state, memberId);
  if (state.status !== 'lobby') throw new DomainError('conflict', 'This Session has already started');
  state.status = 'voting';
  return [{ type: 'session_started' }, ...checkExhausted(state)];
}

/**
 * The movie this Member should vote on now. Calling it again before voting
 * returns the same movie.
 */
export function currentTurn(state: SessionState, memberId: string): Turn {
  switch (state.status) {
    case 'lobby':
      throw new DomainError('conflict', 'The Host has not started this Session yet');
    case 'matched':
      return { kind: 'matched', movie: state.movies[state.matchId!] };
    case 'exhausted':
      return { kind: 'exhausted' };
  }

  const held = state.holding[memberId];
  if (held !== undefined) return { kind: 'movie', movie: state.movies[held] };

  const forwardedIndex = state.forwarded.findIndex(
    (id) => !approvalsOf(state, id).some((a) => a.memberId === memberId),
  );
  let next: number | undefined;
  if (forwardedIndex !== -1) [next] = state.forwarded.splice(forwardedIndex, 1);
  else next = state.fresh.shift();

  if (next === undefined) return { kind: 'waiting' };
  state.holding[memberId] = next;
  return { kind: 'movie', movie: state.movies[next] };
}

export function castVote(
  state: SessionState,
  memberId: string,
  movieId: number,
  vote: Vote,
  now: number,
): SessionEvent[] {
  if (state.status !== 'voting') throw new DomainError('conflict', 'This Session is not open for voting');
  if (state.holding[memberId] !== movieId) {
    throw new DomainError('conflict', 'You can only vote on your current movie');
  }
  delete state.holding[memberId];

  const record = (state.votes[movieId] ??= { approvals: [], declinedBy: null });
  if (vote === 'decline') {
    record.declinedBy = memberId;
    return checkExhausted(state);
  }

  record.approvals.push({ memberId, at: now });
  if (isUnanimous(state, movieId)) return declareMatch(state, movieId);

  state.forwarded.push(movieId);
  return [{ type: 'pool_changed' }];
}

/**
 * The next fresh movies whose streaming services are not checked yet, among
 * the first `count` fresh ones.
 */
export function uncheckedFresh(state: SessionState, count: number): number[] {
  return state.fresh.slice(0, count).filter((id) => state.movies[id]?.services === undefined);
}

/**
 * Stores the checked streaming services per movie id. A movie that streams on
 * none of the Session's services leaves the Movie Pool before anyone sees it.
 */
export function applyServiceChecks(state: SessionState, checks: Map<number, Provider[]>): SessionEvent[] {
  let removed = false;
  for (const [id, services] of checks) {
    const movie = state.movies[id];
    if (!movie || movie.services !== undefined) continue;
    if (services.length > 0) {
      movie.services = services;
      continue;
    }
    // Only fresh movies are checked, so nobody holds or has voted on it.
    const index = state.fresh.indexOf(id);
    if (index === -1) continue;
    state.fresh.splice(index, 1);
    removed = true;
  }
  return removed ? [{ type: 'pool_changed' }, ...checkExhausted(state)] : [];
}

/** Host-only: refill an exhausted Movie Pool with the next batch. */
export function loadMoreMovies(
  state: SessionState,
  memberId: string,
  batch: { movies: Movie[]; tmdbOffset: number; tmdbExhausted: boolean },
): SessionEvent[] {
  requireHost(state, memberId);
  if (state.status !== 'exhausted') {
    throw new DomainError('conflict', 'More movies can only be loaded once the Movie Pool is empty');
  }
  state.tmdbOffset = batch.tmdbOffset;
  state.tmdbExhausted = batch.tmdbExhausted;
  const added = appendMovies(state, batch.movies);
  if (added === 0) {
    throw new DomainError('unprocessable', 'TMDB has no more movies for these Session Settings');
  }
  state.status = 'voting';
  return [{ type: 'movies_loaded', count: added }, { type: 'pool_changed' }];
}

/** The movie with the most Approves; ties go to whichever reached that count first. */
export function closestResult(state: SessionState): { movie: Movie; approvals: number } | null {
  let best: { id: number; count: number; reachedAt: number } | null = null;
  for (const [id, record] of Object.entries(state.votes)) {
    const count = record.approvals.length;
    if (count === 0) continue;
    const reachedAt = record.approvals[count - 1].at;
    if (!best || count > best.count || (count === best.count && reachedAt < best.reachedAt)) {
      best = { id: Number(id), count, reachedAt };
    }
  }
  return best ? { movie: state.movies[best.id], approvals: best.count } : null;
}

export function requireHost(state: SessionState, memberId: string): void {
  if (state.hostId !== memberId) throw new DomainError('forbidden', 'Only the Host can do this');
}

/** Whether a TMDB batch has any movie that is neither excluded nor already in the Session. */
export function addsMovies(state: SessionState, movies: Movie[]): boolean {
  const excluded = new Set(state.excluded ?? []);
  return movies.some((m) => !state.movies[m.id] && !excluded.has(m.id));
}

/** Moves past TMDB results that added nothing, so the next Load more starts after them. */
export function skipMovies(state: SessionState, tmdbOffset: number, tmdbExhausted: boolean): SessionEvent[] {
  state.tmdbOffset = tmdbOffset;
  state.tmdbExhausted = tmdbExhausted;
  return [];
}

/** Every movie in the Movie Pool so far, voted on or not, counted once. */
export function poolSize(state: SessionState): number {
  return new Set([
    ...state.fresh,
    ...state.forwarded,
    ...Object.values(state.holding),
    ...Object.keys(state.votes).map(Number),
  ]).size;
}

/** Only called in the lobby, so nobody holds or has voted on these movies yet. */
function exclude(state: SessionState, ids: number[]): void {
  if (ids.length === 0) return;
  const excluded = new Set([...(state.excluded ?? []), ...ids]);
  state.excluded = [...excluded];
  state.fresh = state.fresh.filter((id) => !excluded.has(id));
}

function appendMovies(state: SessionState, movies: Movie[]): number {
  const excluded = new Set(state.excluded ?? []);
  let added = 0;
  for (const movie of movies) {
    if (state.movies[movie.id] || excluded.has(movie.id)) continue;
    state.movies[movie.id] = movie;
    state.fresh.push(movie.id);
    added++;
  }
  return added;
}

function approvalsOf(state: SessionState, movieId: number): Approval[] {
  return state.votes[movieId]?.approvals ?? [];
}

function isUnanimous(state: SessionState, movieId: number): boolean {
  const record = state.votes[movieId];
  if (!record || record.declinedBy) return false;
  return state.members.every((m) => record.approvals.some((a) => a.memberId === m.id));
}

function findUnanimous(state: SessionState): number | null {
  // Oldest waiting Approve first, so the result is deterministic.
  for (const id of state.forwarded) if (isUnanimous(state, id)) return id;
  return null;
}

function declareMatch(state: SessionState, movieId: number): SessionEvent[] {
  state.status = 'matched';
  state.matchId = movieId;
  state.holding = {};
  state.forwarded = state.forwarded.filter((id) => id !== movieId);
  return [{ type: 'match', movieId }];
}

function checkExhausted(state: SessionState): SessionEvent[] {
  const empty =
    state.fresh.length === 0 &&
    state.forwarded.length === 0 &&
    Object.keys(state.holding).length === 0;
  if (state.status !== 'voting' || !empty) return [];
  state.status = 'exhausted';
  return [{ type: 'exhausted' }];
}
