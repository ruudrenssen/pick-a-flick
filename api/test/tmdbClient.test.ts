// The TMDB client against a stubbed fetch: which requests it sends and how it
// reads the answers. TMDB itself is never called.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DomainError } from '../src/domain/errors.js';
import { TmdbClient } from '../src/tmdb/client.js';

const settings = { region: 'NL', providers: [8, 337], kidsMode: false, shuffle: false };

type Route = (url: URL) => unknown;

const netflix = { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priority: 1 };

/** Where a movie streams: by default every movie is on Netflix in the Netherlands. */
type Offers = (id: number) => Partial<Record<string, Partial<Record<string, Array<typeof netflix>>>>>;
const onNetflixNL: Offers = () => ({ NL: { flatrate: [netflix] } });

/**
 * Answers each request by path; records every URL and its headers. A movie's
 * watch providers come from `offers` and are left out of `requests`.
 */
function stubTmdb(routes: Record<string, Route>, offers: Offers = onNetflixNL) {
  const requests: Array<{ url: URL; headers: Headers }> = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL, init?: RequestInit) => {
      const url = new URL(input);
      const path = url.pathname.replace(/^\/3/, '');
      const watch = path.match(/^\/movie\/(\d+)\/watch\/providers$/);
      if (watch) return Response.json({ id: Number(watch[1]), results: offers(Number(watch[1])) });
      requests.push({ url, headers: new Headers(init?.headers) });
      const route = routes[path];
      if (!route) return new Response('not found', { status: 404 });
      const result = route(url);
      return result instanceof Response ? result : Response.json(result);
    }),
  );
  return requests;
}

/** A discover endpoint over `total` movies with ids 1..total, 20 per page. */
function discover(total: number) {
  return (url: URL) => {
    const page = Number(url.searchParams.get('page'));
    const ids = Array.from({ length: 20 }, (_, i) => (page - 1) * 20 + i + 1).filter((id) => id <= total);
    return {
      page,
      total_pages: Math.ceil(total / 20),
      total_results: total,
      results: ids.map((id) => ({
        id,
        title: `Movie ${id}`,
        overview: '',
        release_date: id === 1 ? '' : '2024-01-01',
        poster_path: id === 1 ? null : `/p${id}.jpg`,
        vote_average: 7,
      })),
    };
  };
}

const client = () => new TmdbClient('secret', 'https://tmdb.test/3');

afterEach(() => vi.unstubAllGlobals());

describe('discover', () => {
  it('sends the token and the Session Settings, most popular first', async () => {
    const requests = stubTmdb({ '/discover/movie': discover(40) });
    await client().discover(settings, 0, 5);

    const [{ url, headers }] = requests;
    expect(headers.get('Authorization')).toBe('Bearer secret');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: '1',
      language: 'en-US',
      sort_by: 'popularity.desc',
      include_adult: 'false',
      watch_region: 'NL',
      with_watch_providers: '8|337',
      with_watch_monetization_types: 'flatrate',
    });
  });

  it("caps the certification at the country's Kids Mode rating", async () => {
    const requests = stubTmdb({ '/discover/movie': discover(40) });
    await client().discover({ ...settings, kidsMode: true }, 0, 5);
    expect(requests[0].url.searchParams.get('certification_country')).toBe('NL');
    expect(requests[0].url.searchParams.get('certification.lte')).toBe('12');
  });

  it('starts mid-page at the offset and reads pages until the batch is full', async () => {
    const requests = stubTmdb({ '/discover/movie': discover(100) });
    const batch = await client().discover(settings, 30, 25);

    expect(requests.map((r) => r.url.searchParams.get('page'))).toEqual(['2', '3']);
    expect(batch.movies.map((m) => m.id)).toEqual(Array.from({ length: 25 }, (_, i) => 31 + i));
    expect(batch).toMatchObject({ nextOffset: 55, exhausted: false });
  });

  it('reports exhausted once TMDB has nothing after the batch', async () => {
    stubTmdb({ '/discover/movie': discover(30) });
    const batch = await client().discover(settings, 0);
    expect(batch.movies).toHaveLength(30);
    expect(batch).toMatchObject({ nextOffset: 30, exhausted: true });
  });

  it('stops at an empty page even when TMDB promised more', async () => {
    const requests = stubTmdb({
      '/discover/movie': (url) => ({ ...discover(url.searchParams.get('page') === '1' ? 20 : 0)(url), total_results: 999 }),
    });
    const batch = await client().discover(settings, 0);
    expect(requests).toHaveLength(2);
    expect(batch).toMatchObject({ nextOffset: 20, exhausted: true });
  });

  it('never asks past page 500, the last one TMDB serves', async () => {
    stubTmdb({ '/discover/movie': (url) => ({ ...discover(20_000)(url), total_results: 20_000 }) });
    const batch = await client().discover(settings, 9_990, 250);
    expect(batch.movies).toHaveLength(10);
    expect(batch).toMatchObject({ nextOffset: 10_000, exhausted: true });
  });

  it('turns TMDB movies into Movies, with full poster URLs and their services', async () => {
    const services = [{ id: 8, name: 'Netflix', logoUrl: null }];
    stubTmdb({ '/discover/movie': discover(2) });
    const { movies } = await client().discover(settings, 0);
    expect(movies).toEqual([
      { id: 1, title: 'Movie 1', overview: '', releaseDate: null, posterUrl: null, voteAverage: 7, services },
      {
        id: 2,
        title: 'Movie 2',
        overview: '',
        releaseDate: '2024-01-01',
        posterUrl: 'https://image.tmdb.org/t/p/w780/p2.jpg',
        voteAverage: 7,
        services,
      },
    ]);
  });

  describe('checks every movie against its own watch providers', () => {
    const disney = { provider_id: 337, provider_name: 'Disney Plus', logo_path: null, display_priority: 2 };
    const other = { provider_id: 99, provider_name: 'Other', logo_path: null, display_priority: 0 };
    // Discover lets all of these through; only the ones on a chosen service in the region stay.
    const offers: Offers = (id) =>
      ({
        1: { NL: { flatrate: [netflix] } },
        2: { NL: { rent: [netflix] } }, // only to rent: not on the subscription
        3: { US: { flatrate: [netflix] } }, // streams, but in another region
        4: { NL: { flatrate: [other] } }, // on a service nobody picked
        5: {}, // nowhere at all
        6: { NL: { flatrate: [other, disney, netflix] } },
      })[id] ?? { NL: { flatrate: [netflix] } };

    it('keeps only movies on a chosen service in the region, with those services', async () => {
      stubTmdb({ '/discover/movie': discover(6) }, offers);
      const batch = await client().discover(settings, 0);
      expect(batch.movies.map((m) => [m.id, m.services?.map((s) => s.id)])).toEqual([
        [1, [8]],
        [6, [8, 337]],
      ]);
      expect(batch).toMatchObject({ nextOffset: 6, exhausted: true });
    });

    it('reads on until the batch is full of movies that pass, and resumes after the last one', async () => {
      stubTmdb({ '/discover/movie': discover(100) }, offers);
      const tmdb = client();
      const first = await tmdb.discover(settings, 0, 5);
      expect(first.movies.map((m) => m.id)).toEqual([1, 6, 7, 8, 9]);
      expect(first).toMatchObject({ nextOffset: 9, exhausted: false });
      const next = await tmdb.discover(settings, first.nextOffset, 2);
      expect(next.movies.map((m) => m.id)).toEqual([10, 11]);
    });
  });
});

describe('catalog lookups', () => {
  it('sorts regions by name and asks TMDB only once', async () => {
    const requests = stubTmdb({
      '/watch/providers/regions': () => ({
        results: [
          { iso_3166_1: 'NL', english_name: 'Netherlands' },
          { iso_3166_1: 'BE', english_name: 'Belgium' },
        ],
      }),
    });
    const tmdb = client();
    expect(await tmdb.regions()).toEqual([
      { code: 'BE', name: 'Belgium' },
      { code: 'NL', name: 'Netherlands' },
    ]);
    await tmdb.regions();
    expect(requests).toHaveLength(1);
  });

  it("orders a region's services by TMDB's display priority there, caching per region", async () => {
    const requests = stubTmdb({
      '/discover/movie': discover(40),
      '/watch/providers/movie': () => ({
        results: [
          { provider_id: 1, provider_name: 'Unranked', logo_path: null },
          { provider_id: 8, provider_name: 'Netflix', logo_path: '/n.png', display_priorities: { NL: 2, US: 1 } },
          { provider_id: 337, provider_name: 'Disney Plus', logo_path: '/d.png', display_priorities: { NL: 1 } },
        ],
      }),
    }, (id) => {
      // Every service carries movies on a subscription in both regions.
      const flatrate = [1, 8, 337].map((provider_id) => ({ ...netflix, provider_id }));
      return { NL: { flatrate }, US: { flatrate } };
    });
    const tmdb = client();
    const providers = await tmdb.providers('NL');
    expect(providers.map((p) => p.name)).toEqual(['Disney Plus', 'Netflix', 'Unranked']);
    expect(providers[0].logoUrl).toBe('https://image.tmdb.org/t/p/w780/d.png');
    expect(providers[2].logoUrl).toBeNull();
    expect(requests[0].url.searchParams.get('watch_region')).toBe('NL');

    const lists = () => requests.filter((r) => r.url.pathname.endsWith('/watch/providers/movie'));
    await tmdb.providers('NL');
    await tmdb.providers('US');
    expect(lists()).toHaveLength(2);
  });

  it('lists only services that stream by subscription in the region, not rent or buy stores', async () => {
    const apple = { provider_id: 2, provider_name: 'Apple TV', logo_path: null, display_priority: 0 };
    const requests = stubTmdb(
      {
        '/discover/movie': discover(40),
        '/watch/providers/movie': () => ({
          results: [
            { provider_id: 2, provider_name: 'Apple TV', logo_path: null },
            { provider_id: 8, provider_name: 'Netflix', logo_path: null },
          ],
        }),
      },
      // Discover hands out the same movies for both; only Netflix carries them on a subscription.
      () => ({ NL: { flatrate: [netflix], rent: [apple], buy: [apple] } }),
    );
    expect((await client().providers('NL')).map((p) => p.name)).toEqual(['Netflix']);
    const discovers = requests.filter((r) => r.url.pathname.endsWith('/discover/movie'));
    expect(discovers.map((r) => r.url.searchParams.get('with_watch_providers')).sort()).toEqual(['2', '8']);
    expect(discovers[0].url.searchParams.get('with_watch_monetization_types')).toBe('flatrate');
  });

  it('keeps a service when one of its top movies streams there, not only the first', async () => {
    stubTmdb(
      {
        '/discover/movie': discover(40),
        '/watch/providers/movie': () => ({ results: [{ provider_id: 8, provider_name: 'Netflix', logo_path: null }] }),
      },
      (id) => (id === 3 ? { NL: { flatrate: [netflix] } } : { NL: { rent: [netflix] } }),
    );
    expect((await client().providers('NL')).map((p) => p.id)).toEqual([8]);
  });

  it('lists languages and the regional variants of known ones, without "no language"', async () => {
    stubTmdb({
      '/configuration/languages': () => [
        { iso_639_1: 'nl', english_name: 'Dutch', name: 'Nederlands' },
        { iso_639_1: 'xx', english_name: 'No Language', name: '' },
        { iso_639_1: 'pt', english_name: 'Portuguese', name: 'Português' },
      ],
      '/configuration/primary_translations': () => ['nl-NL', 'pt-BR', 'zz-ZZ'],
    });
    expect(await client().languages()).toEqual([
      { code: 'nl', englishName: 'Dutch', nativeName: 'Nederlands' },
      { code: 'pt', englishName: 'Portuguese', nativeName: 'Português' },
      { code: 'nl-NL', englishName: 'Dutch', nativeName: 'Nederlands' },
      { code: 'pt-BR', englishName: 'Portuguese', nativeName: 'Português' },
    ]);
  });

  it('sorts each country’s certifications from lowest to highest', async () => {
    stubTmdb({
      '/certification/movie/list': () => ({
        certifications: {
          NL: [
            { certification: '12', meaning: 'Twelve', order: 4 },
            { certification: 'AL', meaning: 'All', order: 1 },
          ],
        },
      }),
    });
    const certifications = await client().certifications();
    expect(certifications.NL.map((c) => c.certification)).toEqual(['AL', '12']);
  });
});

describe('details', () => {
  it('asks for images in the language, English and without text, with the credits', async () => {
    const requests = stubTmdb({ '/movie/7': () => ({ title: 'Zeven', overview: 'Een film' }) });
    await client().details(7, 'nl-NL');
    expect(Object.fromEntries(requests[0].url.searchParams)).toEqual({
      language: 'nl-NL',
      append_to_response: 'images,credits,release_dates,watch/providers',
      include_image_language: 'nl,en,null',
    });
  });

  it('does not ask for English images twice', async () => {
    const requests = stubTmdb({ '/movie/7': () => ({}) });
    await client().details(7, 'en-US');
    expect(requests[0].url.searchParams.get('include_image_language')).toBe('en,null');
  });

  it('reads text, images, credits and facts', async () => {
    stubTmdb({
      '/movie/7': () => ({
        title: 'Zeven',
        overview: 'Een film',
        images: {
          posters: [{ iso_639_1: '', file_path: '/p.jpg', vote_average: 5.5, vote_count: 3 }],
          logos: [{ iso_639_1: 'nl', file_path: '/l.png', vote_average: 4, vote_count: 1 }],
        },
        credits: { crew: [{ name: 'Someone', job: 'Director' }] },
        genres: [{ id: 18, name: 'Drama' }],
        origin_country: ['NL'],
        original_language: 'nl',
        release_dates: { results: [{ iso_3166_1: 'NL', release_dates: [{ certification: '12', type: 3 }] }] },
        'watch/providers': {
          results: {
            NL: {
              flatrate: [
                { provider_id: 337, provider_name: 'Disney Plus', logo_path: '/d.png', display_priority: 2 },
                { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priority: 1 },
              ],
              rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: null, display_priority: 0 }],
            },
            US: { buy: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: null, display_priority: 0 }] },
          },
        },
      }),
    });
    expect(await client().details(7, 'nl-NL')).toEqual({
      title: 'Zeven',
      overview: 'Een film',
      posters: [{ language: null, url: 'https://image.tmdb.org/t/p/w780/p.jpg', score: 5.5, voteCount: 3 }],
      logos: [{ language: 'nl', url: 'https://image.tmdb.org/t/p/w500/l.png', score: 4, voteCount: 1 }],
      credits: { directors: ['Someone'], writers: [], music: [], cast: [] },
      genres: ['Drama'],
      originCountries: ['NL'],
      originalLanguage: 'nl',
      certifications: { NL: '12' },
      // Subscriptions only, in display order; a country without any is left out.
      streaming: {
        NL: [
          { id: 8, name: 'Netflix', logoUrl: null },
          { id: 337, name: 'Disney Plus', logoUrl: 'https://image.tmdb.org/t/p/w780/d.png' },
        ],
      },
    });
  });

  it('is empty, not undefined, where TMDB sends nothing', async () => {
    stubTmdb({ '/movie/7': () => ({}) });
    expect(await client().details(7, 'nl-NL')).toMatchObject({ title: '', overview: '', posters: [], logos: [], streaming: {} });
  });
});

describe('errors', () => {
  it('turns a failed TMDB answer into an upstream error', async () => {
    stubTmdb({ '/watch/providers/regions': () => new Response('rate limited', { status: 429 }) });
    const error = await client().regions().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({ code: 'upstream', statusCode: 502 });
    expect((error as Error).message).toMatch(/\/watch\/providers\/regions failed with 429: rate limited/);
  });

  it('turns an unreachable TMDB into an upstream error', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    await expect(client().languages()).rejects.toMatchObject({ code: 'upstream', message: /Could not reach TMDB: fetch failed/ });
  });

  it('does not cache a failed lookup', async () => {
    let fail = true;
    stubTmdb({
      '/watch/providers/regions': () => (fail ? new Response('down', { status: 500 }) : { results: [] }),
    });
    const tmdb = client();
    await expect(tmdb.regions()).rejects.toThrow();
    fail = false;
    expect(await tmdb.regions()).toEqual([]);
  });
});
