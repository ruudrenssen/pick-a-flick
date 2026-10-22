import { randomBytes, randomUUID } from 'node:crypto';
import { DomainError } from './domain/errors.js';
import * as session from './domain/session.js';
import type { Member, Movie, SessionEvent, SessionState, Settings, Vote } from './domain/session.js';
import type { EventBus } from './events/bus.js';
import type { Deletion, SessionStore } from './store/sessionStore.js';
import type { MovieSource } from './tmdb/client.js';
import { KidsRatings } from './tmdb/kids.js';

export interface Deps {
  store: SessionStore;
  movies: MovieSource;
  bus: EventBus;
  now?: () => number;
  random?: () => number;
}

export interface MemberView {
  id: string;
  nickname: string;
  isHost: boolean;
}

export interface SessionView {
  code: string;
  status: session.SessionStatus;
  settings: Settings;
  you: MemberView;
  members: MemberView[];
  moviesLeft: number;
  canLoadMore: boolean;
  match: Movie | null;
}

export interface TurnView {
  status: session.Turn['kind'];
  movie: Movie | null;
}

/** Glues the pure Session rules to Redis, TMDB and the event stream. */
export class SessionService {
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly kids: KidsRatings;

  constructor(private readonly deps: Deps) {
    this.now = deps.now ?? Date.now;
    this.random = deps.random ?? Math.random;
    this.kids = new KidsRatings(deps.movies);
  }

  async create(nickname: string, settings: Settings) {
    await this.kids.assertSupported(settings);
    const batch = await this.deps.movies.discover(settings, 0);
    const host = this.newMember(nickname);
    const state = await this.deps.store.create((code) =>
      session.createSession({
        code,
        host,
        settings,
        movies: this.order(batch.movies, settings),
        tmdbOffset: batch.nextOffset,
        tmdbExhausted: batch.exhausted,
        now: this.now(),
      }),
    );
    return { token: host.token, session: view(state, host) };
  }

  async join(code: string, nickname: string) {
    const member = this.newMember(nickname);
    const state = await this.mutate(code, (state) => session.addMember(state, member));
    return { token: member.token, session: view(state, member) };
  }

  async get(code: string, token: string): Promise<SessionView> {
    const state = await this.deps.store.get(code);
    return view(state, session.findMemberByToken(state, token));
  }

  async leave(code: string, token: string): Promise<void> {
    let events: SessionEvent[] = [];
    let realCode = code;
    await this.deps.store.update<Deletion | undefined>(code, (state) => {
      realCode = state.code;
      const member = session.findMemberByToken(state, token);
      const result = session.removeMember(state, member.id);
      if (result === 'empty') return { deleteSession: true };
      events = result;
      return undefined;
    });
    await this.deps.bus.publish(realCode, events);
  }

  async start(code: string, token: string): Promise<SessionView> {
    return this.mutateAsMember(code, token, (state, member) => session.start(state, member.id));
  }

  async current(code: string, token: string): Promise<TurnView> {
    let turn!: session.Turn;
    await this.deps.store.update(code, (state) => {
      turn = session.currentTurn(state, session.findMemberByToken(state, token).id);
    });
    return turnView(turn);
  }

  async vote(code: string, token: string, movieId: number, vote: Vote): Promise<TurnView> {
    let turn!: session.Turn;
    await this.mutateAsMember(code, token, (state, member) => {
      const events = session.castVote(state, member.id, movieId, vote, this.now());
      // Hand out the next movie in the same write, so a vote never leaves you empty-handed.
      turn = state.status === 'voting' ? session.currentTurn(state, member.id) : statusTurn(state);
      return events;
    });
    return turnView(turn);
  }

  async loadMore(code: string, token: string): Promise<SessionView> {
    const before = await this.deps.store.get(code);
    const host = session.findMemberByToken(before, token);
    session.requireHost(before, host.id);
    if (before.status !== 'exhausted') {
      throw new DomainError('conflict', 'More movies can only be loaded once the Movie Pool is empty');
    }
    if (before.tmdbExhausted) {
      throw new DomainError('unprocessable', 'TMDB has no more movies for these Session Settings');
    }
    const batch = await this.deps.movies.discover(before.settings, before.tmdbOffset);
    return this.mutateAsMember(code, token, (state, member) =>
      session.loadMoreMovies(state, member.id, {
        movies: this.order(batch.movies, state.settings),
        tmdbOffset: batch.nextOffset,
        tmdbExhausted: batch.exhausted,
      }),
    );
  }

  async closest(code: string, token: string) {
    const state = await this.deps.store.get(code);
    session.findMemberByToken(state, token);
    if (state.status === 'lobby') throw new DomainError('conflict', 'Voting has not started yet');
    const result = session.closestResult(state);
    return {
      movie: result?.movie ?? null,
      approvals: result?.approvals ?? 0,
      members: state.members.length,
    };
  }

  /** Checks the token, then streams this Session's events until `unsubscribe` is called. */
  async subscribe(code: string, token: string, listener: (event: SessionEvent) => void) {
    const state = await this.deps.store.get(code);
    session.findMemberByToken(state, token);
    return this.deps.bus.subscribe(state.code, listener);
  }

  private async mutate(code: string, change: (state: SessionState) => SessionEvent[]) {
    let events: SessionEvent[] = [];
    const state = await this.deps.store.update(code, (state) => {
      events = change(state);
      return state;
    });
    await this.deps.bus.publish(state.code, events);
    return state;
  }

  private async mutateAsMember(
    code: string,
    token: string,
    change: (state: SessionState, member: Member) => SessionEvent[],
  ): Promise<SessionView> {
    let member!: Member;
    const state = await this.mutate(code, (state) => {
      member = session.findMemberByToken(state, token);
      return change(state, member);
    });
    return view(state, member);
  }

  private newMember(nickname: string): Member {
    return {
      id: randomUUID(),
      nickname: nickname.trim(),
      joinedAt: this.now(),
      token: randomBytes(24).toString('base64url'),
    };
  }

  private order(movies: Movie[], settings: Settings): Movie[] {
    if (!settings.shuffle) return movies;
    const shuffled = [...movies];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }
}

function view(state: SessionState, viewer: Member): SessionView {
  const memberView = (m: Member): MemberView => ({
    id: m.id,
    nickname: m.nickname,
    isHost: m.id === state.hostId,
  });
  return {
    code: state.code,
    status: state.status,
    settings: state.settings,
    you: memberView(state.members.find((m) => m.id === viewer.id) ?? viewer),
    members: state.members.map(memberView),
    moviesLeft: state.fresh.length + state.forwarded.length + Object.keys(state.holding).length,
    canLoadMore: state.status === 'exhausted' && !state.tmdbExhausted,
    match: state.matchId === null ? null : state.movies[state.matchId],
  };
}

function statusTurn(state: SessionState): session.Turn {
  return state.status === 'matched'
    ? { kind: 'matched', movie: state.movies[state.matchId!] }
    : { kind: 'exhausted' };
}

function turnView(turn: session.Turn): TurnView {
  return { status: turn.kind, movie: 'movie' in turn ? turn.movie : null };
}
