// Runs the real app against a real Redis (REDIS_URL, default localhost:6379,
// database 15) with TMDB faked out.
import { readFileSync } from 'node:fs';
import { Redis } from 'ioredis';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { DomainError } from '../src/domain/errors.js';
import { EventBus } from '../src/events/bus.js';
import type { Deps } from '../src/service.js';
import { SessionStore } from '../src/store/sessionStore.js';
import { MovieLocalizer } from '../src/tmdb/localizer.js';
import { FakeMovieSource, movie } from './fakes.js';
import { redisUrl } from './redis.js';

let redis: Redis;
let subscriber: Redis;
let store: SessionStore;
let tmdb: FakeMovieSource;
let app: Awaited<ReturnType<typeof buildApp>>;

async function startApp(source = new FakeMovieSource(), extra: Partial<Deps> = {}) {
  tmdb = source;
  store = new SessionStore(redis);
  subscriber = redis.duplicate();
  app = await buildApp({
    store,
    movies: tmdb,
    bus: new EventBus(redis, subscriber),
    localizer: new MovieLocalizer(tmdb, redis),
    ...extra,
  });
}

async function stopApp() {
  await app.close();
  await store.close();
  subscriber.disconnect();
}

beforeAll(() => {
  redis = new Redis(redisUrl(15));
});

beforeEach(async () => {
  await redis.flushdb();
  await startApp();
});

afterEach(stopApp);

afterAll(() => redis.disconnect());

const settings = { region: 'NL', providers: [8], kidsMode: false, shuffle: false };
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

async function createSession(body: object = { nickname: 'Rudy', settings }) {
  const res = await app.inject({ method: 'POST', url: '/sessions', payload: body });
  return { res, body: res.json() };
}

describe('API', () => {
  it('serves the Swagger UI and OpenAPI document', async () => {
    expect((await app.inject('/docs')).statusCode).toBeLessThan(400);
    const spec = (await app.inject('/docs/json')).json();
    expect(Object.keys(spec.paths)).toContain('/sessions/{code}/votes');
  });

  it('creates a Session with 250 preloaded movies and a 12 hour expiry', async () => {
    const { res, body } = await createSession();
    expect(res.statusCode).toBe(201);
    expect(body.session).toMatchObject({ status: 'lobby', moviesLeft: 250, you: { nickname: 'Rudy', isHost: true } });
    expect(body.session.code).toMatch(/^[A-Z]{4}$/);
    expect(body).not.toHaveProperty('session.members.0.token');
    const ttl = await redis.ttl(`session:${body.session.code}`);
    expect(ttl).toBeGreaterThan(12 * 3600 - 10);
  });

  it('rejects Kids Mode where TMDB does not recognise the rating cap', async () => {
    const { res } = await createSession({ nickname: 'Rudy', settings: { ...settings, region: 'IN', kidsMode: true } });
    expect(res.statusCode).toBe(400);
    expect(tmdb.calls).toHaveLength(0);
  });

  it('accepts Kids Mode where the rating cap is recognised', async () => {
    const { res } = await createSession({ nickname: 'Rudy', settings: { ...settings, kidsMode: true } });
    expect(res.statusCode).toBe(201);
  });

  it('lists the Kids Mode cap per country with its TMDB description', async () => {
    const ratings = (await app.inject('/catalog/kids-ratings')).json();
    expect(ratings.find((r: { region: string }) => r.region === 'NL')).toEqual({
      region: 'NL',
      maxCertification: '12',
      meaning: '12 meaning',
      options: ['AL', '6', '9', '12', '16'],
    });
    expect(ratings.find((r: { region: string }) => r.region === 'IN').maxCertification).toBeNull();
  });

  it('validates the request body', async () => {
    const { res } = await createSession({ nickname: '', settings });
    expect(res.statusCode).toBe(400);
  });

  it('requires a valid member token', async () => {
    const { body } = await createSession();
    const code = body.session.code;
    expect((await app.inject(`/sessions/${code}`)).statusCode).toBe(401);
    expect((await app.inject({ url: `/sessions/${code}`, headers: bearer('nope') })).statusCode).toBe(401);
    expect((await app.inject({ url: `/sessions/${code}`, headers: bearer(body.token) })).statusCode).toBe(200);
  });

  it('takes excluded movies out of the pool when creating and joining', async () => {
    await stopApp();
    await startApp(new FakeMovieSource(3));
    const host = await createSession({ nickname: 'Rudy', settings, excluded: [1] });
    expect(host.res.statusCode).toBe(201);
    const code: string = host.body.session.code;
    const join = await app.inject({
      method: 'POST',
      url: `/sessions/${code}/members`,
      payload: { nickname: 'Sam', excluded: [2, 2, 42] },
    });
    expect(join.statusCode).toBe(201);
    await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: bearer(host.body.token) });

    const turn = (await app.inject({ url: `/sessions/${code}/current`, headers: bearer(host.body.token) })).json();
    expect(turn).toMatchObject({ status: 'movie', movie: { id: 3 } });
    const view = (await app.inject({ url: `/sessions/${code}`, headers: bearer(join.json().token) })).json();
    expect(view.poolSize).toBe(1);
    // Nobody learns which movies were excluded, or by whom.
    for (const body of [host.res.body, join.body, JSON.stringify(view)]) expect(body).not.toContain('excluded');
  });

  it('loads past whole batches of excluded movies', async () => {
    await stopApp();
    await startApp(new FakeMovieSource(600));
    const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const host = await createSession({ nickname: 'Rudy', settings, excluded: range(1, 250) });
    const code: string = host.body.session.code;
    const auth = bearer(host.body.token);
    await app.inject({ method: 'POST', url: `/sessions/${code}/members`, payload: { nickname: 'Sam', excluded: range(251, 500) } });
    const started = await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: auth });
    expect(started.json()).toMatchObject({ status: 'exhausted', canLoadMore: true });

    const more = await app.inject({ method: 'POST', url: `/sessions/${code}/load-more`, headers: auth });
    expect(more.json()).toMatchObject({ status: 'voting', moviesLeft: 100 });
    const turn = (await app.inject({ url: `/sessions/${code}/current`, headers: auth })).json();
    expect(turn).toMatchObject({ status: 'movie', movie: { id: 501 } });
  });

  it('stops offering Load more once TMDB has only excluded movies left', async () => {
    await stopApp();
    await startApp(new FakeMovieSource(500));
    const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const host = await createSession({ nickname: 'Rudy', settings, excluded: range(1, 500) });
    const code: string = host.body.session.code;
    const auth = bearer(host.body.token);
    await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: auth });

    const more = await app.inject({ method: 'POST', url: `/sessions/${code}/load-more`, headers: auth });
    expect(more.statusCode).toBe(422);
    const view = (await app.inject({ url: `/sessions/${code}`, headers: auth })).json();
    expect(view).toMatchObject({ status: 'exhausted', canLoadMore: false });
  });

  it('rejects more than 2000 excluded movies', async () => {
    const excluded = Array.from({ length: 2001 }, (_, i) => i + 1);
    const { res } = await createSession({ nickname: 'Rudy', settings, excluded });
    expect(res.statusCode).toBe(400);
  });

  it('plays a whole Session from join to Match', async () => {
    const host = await createSession();
    const code: string = host.body.session.code;
    const join = await app.inject({
      method: 'POST',
      url: `/sessions/${code.toLowerCase()}/members`,
      payload: { nickname: 'Sam' },
    });
    expect(join.statusCode).toBe(201);
    const guest = join.json();

    const notHost = await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: bearer(guest.token) });
    expect(notHost.statusCode).toBe(403);
    const started = await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: bearer(host.body.token) });
    expect(started.json().status).toBe('voting');

    const late = await app.inject({ method: 'POST', url: `/sessions/${code}/members`, payload: { nickname: 'Late' } });
    expect(late.statusCode).toBe(409);

    const hostTurn = (await app.inject({ url: `/sessions/${code}/current`, headers: bearer(host.body.token) })).json();
    expect(hostTurn).toMatchObject({ status: 'movie', movie: { id: 1 } });

    const afterApprove = await app.inject({
      method: 'POST',
      url: `/sessions/${code}/votes`,
      headers: bearer(host.body.token),
      payload: { movieId: 1, vote: 'approve' },
    });
    expect(afterApprove.json()).toMatchObject({ status: 'movie', movie: { id: 2 } });

    const guestTurn = (await app.inject({ url: `/sessions/${code}/current`, headers: bearer(guest.token) })).json();
    expect(guestTurn.movie.id).toBe(1);

    const match = await app.inject({
      method: 'POST',
      url: `/sessions/${code}/votes`,
      headers: bearer(guest.token),
      payload: { movieId: 1, vote: 'approve' },
    });
    expect(match.json()).toMatchObject({ status: 'matched', movie: { id: 1 } });

    const session = (await app.inject({ url: `/sessions/${code}`, headers: bearer(host.body.token) })).json();
    expect(session).toMatchObject({ status: 'matched', match: { id: 1 } });
  });

  it('keeps every vote when Members vote at the same time', async () => {
    const host = await createSession();
    const code: string = host.body.session.code;
    const tokens = [host.body.token];
    for (const nickname of ['B', 'C', 'D', 'E']) {
      const res = await app.inject({ method: 'POST', url: `/sessions/${code}/members`, payload: { nickname } });
      tokens.push(res.json().token);
    }
    await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: bearer(tokens[0]) });
    const turns = await Promise.all(
      tokens.map(async (t) => (await app.inject({ url: `/sessions/${code}/current`, headers: bearer(t) })).json()),
    );
    expect(new Set(turns.map((t) => t.movie.id)).size).toBe(5);

    const results = await Promise.all(
      tokens.map((t, i) =>
        app.inject({
          method: 'POST',
          url: `/sessions/${code}/votes`,
          headers: bearer(t),
          payload: { movieId: turns[i].movie.id, vote: 'decline' },
        }),
      ),
    );
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200, 200, 200]);
    const session = (await app.inject({ url: `/sessions/${code}`, headers: bearer(tokens[0]) })).json();
    // 250 movies, 5 declined, 5 freshly handed out by the vote responses.
    expect(session.moviesLeft).toBe(245);
  });

  it('loads the next 250 when the pool runs out, then shows the Closest Result', async () => {
    await stopApp();
    await startApp(new FakeMovieSource(252));

    const host = await createSession();
    const code: string = host.body.session.code;
    const auth = bearer(host.body.token);
    await app.inject({ method: 'POST', url: `/sessions/${code}/members`, payload: { nickname: 'Sam' } });
    await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: auth });

    const early = await app.inject({ method: 'POST', url: `/sessions/${code}/load-more`, headers: auth });
    expect(early.statusCode).toBe(409);

    let turn = (await app.inject({ url: `/sessions/${code}/current`, headers: auth })).json();
    for (let i = 0; turn.status === 'movie'; i++) {
      const vote = i === 0 ? 'approve' : 'decline';
      turn = (
        await app.inject({
          method: 'POST',
          url: `/sessions/${code}/votes`,
          headers: auth,
          payload: { movieId: turn.movie.id, vote },
        })
      ).json();
    }
    // The approved movie is waiting for Sam, so the host waits rather than seeing exhausted.
    expect(turn.status).toBe('waiting');

    const samToken = (await store.get(code)).members[1].token;
    const samTurn = (await app.inject({ url: `/sessions/${code}/current`, headers: bearer(samToken) })).json();
    expect(samTurn.movie.id).toBe(1);
    const last = await app.inject({
      method: 'POST',
      url: `/sessions/${code}/votes`,
      headers: bearer(samToken),
      payload: { movieId: 1, vote: 'decline' },
    });
    expect(last.json().status).toBe('exhausted');

    const more = await app.inject({ method: 'POST', url: `/sessions/${code}/load-more`, headers: auth });
    expect(more.json()).toMatchObject({ status: 'voting', moviesLeft: 2, canLoadMore: false });
    expect(tmdb.calls.map((c) => c.offset)).toEqual([0, 250]);

    const closest = (await app.inject({ url: `/sessions/${code}/closest`, headers: auth })).json();
    expect(closest).toMatchObject({ movie: { id: 1 }, approvals: 1, members: 2 });
  });

  describe('streaming check', () => {
    async function started() {
      const host = await createSession();
      const code: string = host.body.session.code;
      const auth = bearer(host.body.token);
      const start = await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: auth });
      const vote = async (movieId: number) => {
        await app.inject({ url: `/sessions/${code}/current`, headers: auth });
        return (
          await app.inject({ method: 'POST', url: `/sessions/${code}/votes`, headers: auth, payload: { movieId, vote: 'decline' } })
        ).json();
      };
      return { code, auth, start, vote };
    }

    it('creates a Session without checking any movie, then checks one per Member plus a buffer at the start', async () => {
      const host = await createSession();
      expect(host.res.statusCode).toBe(201);
      expect(tmdb.serviceCalls).toEqual([]);
      await app.inject({ method: 'POST', url: `/sessions/${host.body.session.code}/start`, headers: bearer(host.body.token) });
      expect(tmdb.serviceCalls).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('checks the next movie with every vote', async () => {
      const { vote } = await started();
      tmdb.serviceCalls = [];
      expect(await vote(1)).toMatchObject({ movie: { id: 2 } });
      expect(tmdb.serviceCalls).toEqual([7]);
    });

    it('never hands out a movie that streams on none of the services, and checks the next one instead', async () => {
      tmdb.unavailable = new Set([2, 3, 5]);
      const { start, vote } = await started();
      expect(start.json()).toMatchObject({ status: 'voting', moviesLeft: 247 });
      // 2, 3 and 5 fail, so the next round looks twice as far ahead.
      expect(tmdb.serviceCalls).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
      expect(await vote(1)).toMatchObject({ movie: { id: 4, services: [{ id: 8 }] } });
      expect(await vote(4)).toMatchObject({ movie: { id: 6 } });
    });

    it('runs out once no movie left streams on the services', async () => {
      tmdb.unavailable = new Set(Array.from({ length: 250 }, (_, i) => i + 2));
      const { start, vote } = await started();
      expect(start.json()).toMatchObject({ status: 'voting', moviesLeft: 1 });
      expect(await vote(1)).toMatchObject({ status: 'exhausted', movie: null });
    });

    it('still hands out a movie when TMDB cannot be reached for the check', async () => {
      tmdb.services = async () => {
        throw new Error('TMDB is down');
      };
      const { start, code, auth } = await started();
      expect(start.statusCode).toBe(200);
      expect((await app.inject({ url: `/sessions/${code}/current`, headers: auth })).json()).toMatchObject({ movie: { id: 1 } });
    });
  });

  describe('movie language', () => {
    async function votingSession(language: string) {
      const host = await createSession({ nickname: 'Rudy', language, settings });
      const code: string = host.body.session.code;
      await app.inject({ method: 'POST', url: `/sessions/${code}/start`, headers: bearer(host.body.token) });
      const current = async () =>
        (await app.inject({ url: `/sessions/${code}/current`, headers: bearer(host.body.token) })).json();
      return { code, token: host.body.token as string, current };
    }

    it('shows each Member titles in their own language', async () => {
      tmdb.translations.set('1:nl-NL', { title: 'Film 1', overview: 'Een film' });
      const { current } = await votingSession('nl-NL');
      expect((await current()).movie).toMatchObject({ id: 1, title: 'Film 1', overview: 'Een film' });
    });

    it('falls back to the base language, then English, field by field', async () => {
      tmdb.translations.set('1:pt', { title: '', overview: 'Um filme' });
      const { current } = await votingSession('pt-BR');
      expect((await current()).movie).toMatchObject({ title: 'Movie 1', overview: 'Um filme' });
      expect(tmdb.detailCalls).toEqual(['1:pt-BR', '1:pt']);
    });

    it('caches translations and images in Redis', async () => {
      tmdb.translations.set('1:nl-NL', { title: 'Film 1', overview: 'Een film' });
      const { current } = await votingSession('nl-NL');
      await current();
      expect((await current()).movie).toMatchObject({ title: 'Film 1', logoUrl: null, posterUrl: null });
      expect(tmdb.detailCalls).toEqual(['1:nl-NL']);
    });

    it('shows English when TMDB fails, without blocking the vote', async () => {
      const { current } = await votingSession('xx');
      expect(await current()).toMatchObject({ status: 'movie', movie: { title: 'Movie 1' } });
    });

    it('calls TMDB for English only once, for the images', async () => {
      const { current } = await votingSession('en-US');
      await current();
      expect(tmdb.detailCalls).toEqual(['1:en-US']);
    });

    it('lets a Member change language', async () => {
      tmdb.translations.set('1:de-DE', { title: 'Film eins', overview: 'Ein Film' });
      const { code, token, current } = await votingSession('en-US');
      const res = await app.inject({
        method: 'PATCH',
        url: `/sessions/${code}/members/me`,
        headers: bearer(token),
        payload: { language: 'de-DE' },
      });
      expect(res.json().you.language).toBe('de-DE');
      expect((await current()).movie.title).toBe('Film eins');
    });

    const image = (language: string | null, score: number, voteCount = 1) => ({
      language,
      url: `https://img/${language}-${score}-${voteCount}.png`,
      score,
      voteCount,
    });

    it("shows the logo in the Member's language, then English, best scored first", async () => {
      tmdb.images.set(1, {
        posters: [],
        logos: [image('en', 9), image(null, 10), image('pt', 5), image('pt', 6, 1), image('pt', 6, 3)],
      });
      expect((await (await votingSession('pt-BR')).current()).movie.logoUrl).toBe('https://img/pt-6-3.png');
      expect((await (await votingSession('en-US')).current()).movie.logoUrl).toBe('https://img/en-9-1.png');
      expect((await (await votingSession('nl-NL')).current()).movie.logoUrl).toBe('https://img/en-9-1.png');
    });

    it('falls back to a logo without text when there is no logo in the language or English', async () => {
      tmdb.images.set(1, { posters: [], logos: [image(null, 3), image(null, 4)] });
      expect((await (await votingSession('nl-NL')).current()).movie.logoUrl).toBe('https://img/null-4-1.png');
    });

    it("shows a poster without text, then one in the Member's language, then any", async () => {
      tmdb.images.set(1, { posters: [image('en', 9), image('nl', 8), image(null, 2), image(null, 4)], logos: [] });
      expect((await (await votingSession('nl-NL')).current()).movie.posterUrl).toBe('https://img/null-4-1.png');

      tmdb.images.set(2, { posters: [image('en', 9), image('nl', 8), image('nl', 7)], logos: [] });
      tmdb.images.set(3, { posters: [image('en', 5), image('en', 6)], logos: [] });
      const show = (id: number) => new MovieLocalizer(tmdb, redis).localize(movie(id), 'nl-NL', settings);
      expect((await show(2)).posterUrl).toBe('https://img/nl-8-1.png');
      expect((await show(3)).posterUrl).toBe('https://img/en-6-1.png');
    });

    it('keeps the discovered poster when TMDB has no images', async () => {
      const shown = await new MovieLocalizer(tmdb, redis).localize({ ...movie(4), posterUrl: 'https://img/discover.png' }, 'nl-NL', settings);
      expect(shown).toMatchObject({ posterUrl: 'https://img/discover.png', logoUrl: null });
    });

    it('shows cast and crew, and none when TMDB fails', async () => {
      const credits = {
        directors: ['Greta Gerwig'],
        writers: ['Noah Baumbach'],
        music: ['Mark Ronson'],
        cast: [{ name: 'Margot Robbie', character: 'Barbie', profileUrl: 'https://img/margot.jpg' }],
      };
      tmdb.credits.set(1, credits);
      expect((await (await votingSession('nl-NL')).current()).movie.credits).toEqual(credits);
      expect((await (await votingSession('xx')).current()).movie.credits).toEqual({
        directors: [],
        writers: [],
        music: [],
        cast: [],
      });
    });

    it('shows genres, countries of origin and original language, and none when TMDB fails', async () => {
      const facts = { genres: ['Komedie', 'Avontuur'], originCountries: ['US', 'GB'], originalLanguage: 'en' };
      tmdb.facts.set(1, facts);
      expect((await (await votingSession('nl-NL')).current()).movie).toMatchObject(facts);
      expect((await (await votingSession('xx')).current()).movie).toMatchObject({
        genres: [],
        originCountries: [],
        originalLanguage: null,
      });
    });

    it("shows the age certification for the Session's region, and none where it has none", async () => {
      tmdb.ratings.set(1, { US: 'PG-13', NL: '12' });
      expect((await (await votingSession('en-US')).current()).movie.certification).toBe('12');
      tmdb.ratings.set(2, { US: 'R' });
      const show = (id: number) => new MovieLocalizer(tmdb, redis).localize(movie(id), 'en-US', settings);
      expect((await show(2)).certification).toBeNull();
      expect((await (await votingSession('xx')).current()).movie.certification).toBeNull();
    });

    it("shows the Session's streaming services the movie is on in its region, even when its details fail", async () => {
      const netflix = { id: 8, name: 'Netflix', logoUrl: 'https://img/netflix.png' };
      const disney = { id: 337, name: 'Disney Plus', logoUrl: null };
      tmdb.streaming.set(1, { NL: [disney, netflix], US: [netflix] });
      // Settings pick Netflix only, so Disney Plus stays out.
      expect((await (await votingSession('nl-NL')).current()).movie.services).toEqual([netflix]);
      tmdb.streaming.set(2, { US: [netflix] });
      const show = (id: number) => new MovieLocalizer(tmdb, redis).localize(movie(id), 'en-US', settings);
      expect((await show(2)).services).toEqual([]);
      // The services come from the check before the movie was handed out, not from the details.
      expect((await (await votingSession('xx')).current()).movie.services).toEqual([netflix]);
    });

    it('shows the services the movie was checked for when it joined the Movie Pool', async () => {
      const netflix = { id: 8, name: 'Netflix', logoUrl: null };
      // The details (cached for days) say otherwise; the Pool's own check wins.
      tmdb.streaming.set(1, {});
      const show = (services: typeof netflix[]) =>
        new MovieLocalizer(tmdb, redis).localize({ ...movie(1), services }, 'en-US', settings);
      expect((await show([netflix])).services).toEqual([netflix]);
    });

    it('fetches details again when the cached copy predates streaming', async () => {
      const credits = { directors: [], writers: [], music: [], cast: [] };
      const facts = { genres: [], originCountries: [], originalLanguage: null };
      await redis.set(
        'movie:1:nl-NL:details',
        JSON.stringify({ title: 'Oud', overview: '', posters: [], logos: [], credits, ...facts, certifications: {} }),
      );
      tmdb.streaming.set(1, { NL: [{ id: 8, name: 'Netflix', logoUrl: null }] });
      const { current } = await votingSession('nl-NL');
      expect((await current()).movie.services.map((s: { id: number }) => s.id)).toEqual([8]);
    });

    it('fetches details again when the cached copy predates certifications', async () => {
      const credits = { directors: [], writers: [], music: [], cast: [] };
      const facts = { genres: ['Drama'], originCountries: ['FR'], originalLanguage: 'fr' };
      await redis.set('movie:1:nl-NL:details', JSON.stringify({ title: 'Oud', overview: '', posters: [], logos: [], credits, ...facts }));
      tmdb.ratings.set(1, { NL: '16' });
      const { current } = await votingSession('nl-NL');
      expect((await current()).movie.certification).toBe('16');
    });

    it('fetches details again when the cached copy predates genres', async () => {
      const credits = { directors: [], writers: [], music: [], cast: [] };
      await redis.set('movie:1:nl-NL:details', JSON.stringify({ title: 'Oud', overview: '', posters: [], logos: [], credits }));
      tmdb.facts.set(1, { genres: ['Drama'], originCountries: ['FR'], originalLanguage: 'fr' });
      const { current } = await votingSession('nl-NL');
      expect((await current()).movie.genres).toEqual(['Drama']);
    });

    it('fetches details again when the cached copy predates credits', async () => {
      await redis.set('movie:1:nl-NL:details', JSON.stringify({ title: 'Oud', overview: '', posters: [], logos: [] }));
      tmdb.credits.set(1, { directors: ['Someone'], writers: [], music: [], cast: [] });
      const { current } = await votingSession('nl-NL');
      expect((await current()).movie.credits.directors).toEqual(['Someone']);
      expect(tmdb.detailCalls).toContain('1:nl-NL');
    });

    it('rejects a malformed language', async () => {
      const { res } = await createSession({ nickname: 'Rudy', language: 'dutch', settings });
      expect(res.statusCode).toBe(400);
    });
  });

  it('lists languages with their fallback chain', async () => {
    const languages = (await app.inject('/catalog/languages')).json();
    expect(languages.map((l: { code: string }) => l.code)).toEqual(['nl', 'pt', 'pt-BR']);
    expect(languages[2]).toEqual({
      code: 'pt-BR',
      englishName: 'Portuguese',
      nativeName: 'Português',
      fallbacks: ['pt', 'en-US'],
    });
  });

  it('lists catalog lookups', async () => {
    const regions = (await app.inject('/catalog/regions')).json();
    expect(regions).toEqual([{ code: 'NL', name: 'Netherlands', kidsMode: true }]);
    expect((await app.inject('/catalog/providers?region=NL')).json()[0].name).toBe('Netflix');
  });

  it('deletes the Session when the last Member leaves', async () => {
    const host = await createSession();
    const code = host.body.session.code;
    const res = await app.inject({ method: 'DELETE', url: `/sessions/${code}/members/me`, headers: bearer(host.body.token) });
    expect(res.statusCode).toBe(204);
    expect(await redis.exists(`session:${code}`)).toBe(0);
  });

  it('streams events to members', async () => {
    await app.listen({ port: 0 });
    const address = app.server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const host = await createSession();
    const code = host.body.session.code;

    const controller = new AbortController();
    const response = await fetch(`http://127.0.0.1:${port}/sessions/${code}/events?token=${host.body.token}`, {
      signal: controller.signal,
    });
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let received = '';
    const readUntil = async (text: string) => {
      while (!received.includes(text)) received += decoder.decode((await reader.read()).value);
    };

    await readUntil('event: ready');
    await app.inject({ method: 'POST', url: `/sessions/${code}/members`, payload: { nickname: 'Sam' } });
    await readUntil('event: member_joined');
    expect(received).toContain('"nickname":"Sam"');
    controller.abort();
  });
});

describe('API edge cases', () => {
  const post = (url: string, token?: string, payload?: object) =>
    app.inject({ method: 'POST', url, headers: token ? bearer(token) : {}, payload });
  const get = (url: string, token: string) => app.inject({ url, headers: bearer(token) });

  async function lobby() {
    const host = await createSession();
    return { code: host.body.session.code as string, token: host.body.token as string };
  }

  async function voting() {
    const session = await lobby();
    await post(`/sessions/${session.code}/start`, session.token);
    return session;
  }

  it('answers the health check with the version', async () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect((await app.inject('/health')).json()).toEqual({ ok: true, version: pkg.version });
  });

  it('says not found for an unknown Session', async () => {
    const res = await post('/sessions/ZZZZ/members', undefined, { nickname: 'Sam' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: 'not_found', message: 'Session not found or expired' });
  });

  it('rejects a malformed Session Code', async () => {
    expect((await post('/sessions/AB12/members', undefined, { nickname: 'Sam' })).statusCode).toBe(400);
  });

  it('rejects a nickname that is already taken, in any case', async () => {
    const { code } = await lobby();
    const res = await post(`/sessions/${code}/members`, undefined, { nickname: 'RUDY' });
    expect(res.statusCode).toBe(409);
    expect(res.json().message).toMatch(/taken/);
  });

  it('rejects settings without a service or with a malformed region', async () => {
    expect((await createSession({ nickname: 'Rudy', settings: { ...settings, providers: [] } })).res.statusCode).toBe(400);
    expect((await createSession({ nickname: 'Rudy', settings: { ...settings, region: 'nl' } })).res.statusCode).toBe(400);
  });

  it('only accepts a vote on your own current movie', async () => {
    const { code, token } = await voting();
    await get(`/sessions/${code}/current`, token);
    const res = await post(`/sessions/${code}/votes`, token, { movieId: 2, vote: 'approve' });
    expect(res.statusCode).toBe(409);
    expect((await post(`/sessions/${code}/votes`, token, { movieId: 1, vote: 'maybe' })).statusCode).toBe(400);
  });

  it('has no movie to vote on and no Closest Result before the start', async () => {
    const { code, token } = await lobby();
    expect((await get(`/sessions/${code}/current`, token)).statusCode).toBe(409);
    expect((await get(`/sessions/${code}/closest`, token)).statusCode).toBe(409);
  });

  it('rejects a malformed language change', async () => {
    const { code, token } = await lobby();
    const res = await app.inject({ method: 'PATCH', url: `/sessions/${code}/members/me`, headers: bearer(token), payload: { language: 'Dutch' } });
    expect(res.statusCode).toBe(400);
  });

  it('needs a region to list streaming services', async () => {
    expect((await app.inject('/catalog/providers')).statusCode).toBe(400);
    expect((await app.inject('/catalog/providers?region=nl')).statusCode).toBe(400);
  });

  it('shuffles the Movie Pool once, into one order everyone shares', async () => {
    await stopApp();
    // Always swapping with the first movie turns the shuffle into a rotation: 2, 3, … 250, 1.
    await startApp(new FakeMovieSource(), { random: () => 0 });
    const host = await createSession({ nickname: 'Rudy', settings: { ...settings, shuffle: true } });
    const code: string = host.body.session.code;
    const guest = (await post(`/sessions/${code}/members`, undefined, { nickname: 'Sam' })).json();
    await post(`/sessions/${code}/start`, host.body.token);

    expect((await get(`/sessions/${code}/current`, host.body.token)).json().movie.id).toBe(2);
    expect((await get(`/sessions/${code}/current`, guest.token)).json().movie.id).toBe(3);
    expect(tmdb.calls.map((c) => c.offset)).toEqual([0]);
  });

  it('keeps popularity order without Shuffle', async () => {
    await stopApp();
    await startApp(new FakeMovieSource(), { random: () => 0 });
    const { code, token } = await voting();
    expect((await get(`/sessions/${code}/current`, token)).json().movie.id).toBe(1);
  });

  it('only lets the Host load more, and only while TMDB has more', async () => {
    await stopApp();
    await startApp(new FakeMovieSource(2));
    const host = await createSession();
    const code: string = host.body.session.code;
    const guest = (await post(`/sessions/${code}/members`, undefined, { nickname: 'Sam' })).json();
    await post(`/sessions/${code}/start`, host.body.token);
    let turn = (await get(`/sessions/${code}/current`, host.body.token)).json();
    while (turn.status === 'movie') {
      turn = (await post(`/sessions/${code}/votes`, host.body.token, { movieId: turn.movie.id, vote: 'decline' })).json();
    }

    const session = (await get(`/sessions/${code}`, host.body.token)).json();
    expect(session).toMatchObject({ status: 'exhausted', moviesLeft: 0, canLoadMore: false });
    expect((await post(`/sessions/${code}/load-more`, guest.token)).statusCode).toBe(403);
    const more = await post(`/sessions/${code}/load-more`, host.body.token);
    expect(more.statusCode).toBe(422);
    expect(tmdb.calls).toHaveLength(1);
    expect((await get(`/sessions/${code}/closest`, host.body.token)).json()).toEqual({ movie: null, approvals: 0, members: 2 });
  });

  it('passes the Host role on when the Host leaves', async () => {
    const host = await lobby();
    const guest = (await post(`/sessions/${host.code}/members`, undefined, { nickname: 'Sam' })).json();
    const res = await app.inject({ method: 'DELETE', url: `/sessions/${host.code}/members/me`, headers: bearer(host.token) });
    expect(res.statusCode).toBe(204);

    const session = (await get(`/sessions/${host.code}`, guest.token)).json();
    expect(session.you).toMatchObject({ nickname: 'Sam', isHost: true });
    expect(session.members).toHaveLength(1);
    expect((await get(`/sessions/${host.code}`, host.token)).statusCode).toBe(401);
  });

  it('reads Members from before languages existed in English', async () => {
    const { code, token } = await voting();
    const stored = JSON.parse((await redis.get(`session:${code}`))!);
    delete stored.members[0].language;
    await redis.set(`session:${code}`, JSON.stringify(stored), 'KEEPTTL');
    expect((await get(`/sessions/${code}`, token)).json().you.language).toBe('en-US');
    expect((await get(`/sessions/${code}/current`, token)).json().movie.title).toBe('Movie 1');
  });

  it('answers 502 when TMDB fails while creating a Session', async () => {
    await stopApp();
    const source = new FakeMovieSource();
    source.discover = async () => {
      throw new DomainError('upstream', 'TMDB /discover/movie failed with 503');
    };
    await startApp(source);
    const { res } = await createSession();
    expect(res.statusCode).toBe(502);
    expect(res.json().error).toBe('upstream');
  });

  it('hides the details of unexpected errors', async () => {
    await stopApp();
    const source = new FakeMovieSource();
    source.regions = async () => {
      throw new Error('secret internals');
    };
    await startApp(source);
    const res = await app.inject('/catalog/regions');
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: 'internal', message: 'Something went wrong' });
  });

  it('needs a valid token for the event stream', async () => {
    const { code } = await lobby();
    expect((await app.inject(`/sessions/${code}/events`)).statusCode).toBe(401);
    expect((await app.inject(`/sessions/${code}/events?token=nope`)).statusCode).toBe(401);
  });

  it('streams the start, votes and the Match to every Member', async () => {
    await app.listen({ port: 0 });
    const address = app.server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const host = await lobby();
    const guest = (await post(`/sessions/${host.code}/members`, undefined, { nickname: 'Sam' })).json();

    const controller = new AbortController();
    const response = await fetch(`http://127.0.0.1:${port}/sessions/${host.code}/events`, {
      headers: bearer(guest.token),
      signal: controller.signal,
    });
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let received = '';
    const readUntil = async (text: string) => {
      while (!received.includes(text)) received += decoder.decode((await reader.read()).value);
    };
    await readUntil('event: ready');

    await post(`/sessions/${host.code}/start`, host.token);
    await readUntil('event: session_started');
    const turn = (await get(`/sessions/${host.code}/current`, host.token)).json();
    await post(`/sessions/${host.code}/votes`, host.token, { movieId: turn.movie.id, vote: 'approve' });
    await readUntil('event: pool_changed');
    await get(`/sessions/${host.code}/current`, guest.token);
    await post(`/sessions/${host.code}/votes`, guest.token, { movieId: turn.movie.id, vote: 'approve' });
    await readUntil('event: match');
    expect(received).toContain(`data: {"type":"match","movieId":${turn.movie.id}}`);
    controller.abort();
  });
});
