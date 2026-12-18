import { randomBytes, randomUUID } from 'node:crypto';
import { DomainError } from './domain/errors.js';
import * as session from './domain/session.js';
import type { Member, Movie, SessionEvent, SessionState, Settings, Vote } from './domain/session.js';
import type { EventBus } from './events/bus.js';
import type { Deletion, SessionStore } from './store/sessionStore.js';
import { DEFAULT_LANGUAGE } from './i18n/language.js';
import type { MovieSource, Provider } from './tmdb/client.js';
import { KidsRatings } from './tmdb/kids.js';
import type { MovieLocalizer, ShownMovie } from './tmdb/localizer.js';

/** Movies checked ahead beyond one per Member, so a vote rarely waits on TMDB. */
const CHECK_BUFFER = 5;

export interface Deps {
  store: SessionStore;
  movies: MovieSource;
  bus: EventBus;
  localizer: MovieLocalizer;
  now?: () => number;
  random?: () => number;
  /** Fetches TMDB images for the logo proxy; tests swap in a fake. */
  fetchImage?: typeof fetch;
}

export interface MemberView {
  id: string;
  nickname: string;
  language: string;
  isHost: boolean;
}

export interface SessionView {
  code: string;
  status: session.SessionStatus;
  settings: Settings;
  you: MemberView;
  members: MemberView[];
  moviesLeft: number;
  poolSize: number;
  canLoadMore: boolean;
  match: ShownMovie | null;
}

export interface TurnView {
  status: session.Turn['kind'];
  movie: ShownMovie | null;
}

/** Glues the pure Session rules to Redis, TMDB and the event stream. */
/** How many fully excluded TMDB batches one Load more looks past. */
const MAX_SKIPPED_BATCHES = 8;

export class SessionService {
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly kids: KidsRatings;

  constructor(private readonly deps: Deps) {
    this.now = deps.now ?? Date.now;
    this.random = deps.random ?? Math.random;
    this.kids = new KidsRatings(deps.movies);
  }

  async create(nickname: string, settings: Settings, language = DEFAULT_LANGUAGE, excluded: number[] = []) {
    await this.kids.assertSupported(settings);
    const batch = await this.deps.movies.discover(settings, 0);
    const host = this.newMember(nickname, language);
    const state = await this.deps.store.create((code) =>
      session.createSession({
        code,
        host,
        settings,
        movies: this.order(batch.movies, settings),
        tmdbOffset: batch.nextOffset,
        tmdbExhausted: batch.exhausted,
        now: this.now(),
        excluded,
      }),
    );
    return { token: host.token, session: await this.view(state, host) };
  }

  async join(code: string, nickname: string, language = DEFAULT_LANGUAGE, excluded: number[] = []) {
    const member = this.newMember(nickname, language);
    const state = await this.mutate(code, (state) => session.addMember(state, member, excluded));
    return { token: member.token, session: await this.view(state, member) };
  }

  async get(code: string, token: string): Promise<SessionView> {
    const state = await this.deps.store.get(code);
    return this.view(state, session.findMemberByToken(state, token));
  }

  async setLanguage(code: string, token: string, language: string): Promise<SessionView> {
    // Only this Member's own view changes, so nobody else needs an event.
    return this.mutateAsMember(code, token, (state, member) => {
      session.setLanguage(state, member.id, language);
      return [];
    });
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
    const view = await this.mutateAsMember(code, token, (state, member) => session.start(state, member.id));
    await this.checkUpcoming(code);
    return view.status === 'voting' ? this.get(code, token) : view;
  }

  async current(code: string, token: string): Promise<TurnView> {
    await this.checkUpcoming(code);
    let turn!: session.Turn;
    let member!: Member;
    let settings!: Settings;
    await this.deps.store.update(code, (state) => {
      member = session.findMemberByToken(state, token);
      turn = session.currentTurn(state, member.id);
      settings = state.settings;
    });
    return this.turnView(turn, member, settings);
  }

  async vote(code: string, token: string, movieId: number, vote: Vote): Promise<TurnView> {
    await this.checkUpcoming(code);
    let turn!: session.Turn;
    let voter!: Member;
    const view = await this.mutateAsMember(code, token, (state, member) => {
      voter = member;
      const events = session.castVote(state, member.id, movieId, vote, this.now());
      // Hand out the next movie in the same write, so a vote never leaves you empty-handed.
      turn = state.status === 'voting' ? session.currentTurn(state, member.id) : statusTurn(state);
      return events;
    });
    return this.turnView(turn, voter, view.settings);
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
    // Remembered declines can cover whole batches, so skip past those, a few at a time.
    let batch = await this.deps.movies.discover(before.settings, before.tmdbOffset);
    for (let skipped = 1; !batch.exhausted && !session.addsMovies(before, batch.movies); skipped++) {
      if (skipped === MAX_SKIPPED_BATCHES) {
        await this.mutate(code, (state) => session.skipMovies(state, batch.nextOffset, batch.exhausted));
        throw new DomainError('unprocessable', 'The next movies were all excluded; load more again to keep looking');
      }
      batch = await this.deps.movies.discover(before.settings, batch.nextOffset);
    }
    if (!session.addsMovies(before, batch.movies)) {
      await this.mutate(code, (state) => session.skipMovies(state, batch.nextOffset, batch.exhausted));
      throw new DomainError('unprocessable', 'TMDB has no more movies for these Session Settings');
    }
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
    const member = session.findMemberByToken(state, token);
    if (state.status === 'lobby') throw new DomainError('conflict', 'Voting has not started yet');
    const result = session.closestResult(state);
    return {
      movie: result ? await this.deps.localizer.localize(result.movie, languageOf(member), state.settings) : null,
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

  /**
   * Checks where the next fresh movies stream (one per Member plus a buffer)
   * just before they are handed out, so discover's quick list never shows a
   * movie that is not on the Session's services in its region. Movies that
   * fail the check leave the pool and the next ones are checked instead.
   */
  private async checkUpcoming(code: string): Promise<void> {
    // When movies fail, each next round looks twice as far ahead, so a long
    // run of movies on none of the services still takes only a few rounds.
    for (let reach = 1; ; reach *= 2) {
      const state = await this.deps.store.get(code);
      if (state.status !== 'voting') return;
      const ahead = state.members.length + CHECK_BUFFER;
      if (session.uncheckedFresh(state, ahead).length === 0) return;
      const ids = session.uncheckedFresh(state, ahead * reach);
      const checks = new Map<number, Provider[]>();
      await Promise.all(
        ids.map(async (id) => {
          try {
            checks.set(id, await this.deps.movies.services(id, state.settings));
          } catch {
            // TMDB must never block voting: an unchecked movie is still shown.
          }
        }),
      );
      if (checks.size === 0) return;
      await this.mutate(code, (state) => session.applyServiceChecks(state, checks));
    }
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
    return this.view(state, member);
  }

  private async view(state: SessionState, viewer: Member): Promise<SessionView> {
    const { match, ...result } = view(state, viewer);
    return {
      ...result,
      match: match && (await this.deps.localizer.localize(match, result.you.language, state.settings)),
    };
  }

  private async turnView(turn: session.Turn, member: Member, settings: Settings): Promise<TurnView> {
    const movie = 'movie' in turn ? await this.deps.localizer.localize(turn.movie, languageOf(member), settings) : null;
    return { status: turn.kind, movie };
  }

  private newMember(nickname: string, language: string): Member {
    return {
      id: randomUUID(),
      nickname: nickname.trim(),
      language,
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

function view(state: SessionState, viewer: Member): Omit<SessionView, 'match'> & { match: Movie | null } {
  const memberView = (m: Member): MemberView => ({
    id: m.id,
    nickname: m.nickname,
    language: languageOf(m),
    isHost: m.id === state.hostId,
  });
  return {
    code: state.code,
    status: state.status,
    settings: state.settings,
    you: memberView(state.members.find((m) => m.id === viewer.id) ?? viewer),
    members: state.members.map(memberView),
    moviesLeft: state.fresh.length + state.forwarded.length + Object.keys(state.holding).length,
    poolSize: session.poolSize(state),
    canLoadMore: state.status === 'exhausted' && !state.tmdbExhausted,
    match: state.matchId === null ? null : state.movies[state.matchId],
  };
}

function statusTurn(state: SessionState): session.Turn {
  return state.status === 'matched'
    ? { kind: 'matched', movie: state.movies[state.matchId!] }
    : { kind: 'exhausted' };
}

/** Sessions created before Members had a language read in English. */
function languageOf(member: Member): string {
  return member.language ?? DEFAULT_LANGUAGE;
}
