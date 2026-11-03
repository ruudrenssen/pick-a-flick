// A stand-in for TMDB's API, so end-to-end runs never call the real one.
// The API reaches it through TMDB_BASE_URL. Run it with `npm run tmdb`.
import { createServer, type ServerResponse } from 'node:http';

const PORT = Number(process.env.FAKE_TMDB_PORT ?? 3901);

/** How many movies each region has; Belgium runs out quickly on purpose. */
const CATALOG_SIZE: Record<string, number> = { BE: 2 };
const DEFAULT_CATALOG_SIZE = 300;
const PAGE_SIZE = 20;

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

function discover(url: URL) {
  const total = CATALOG_SIZE[url.searchParams.get('watch_region') ?? ''] ?? DEFAULT_CATALOG_SIZE;
  const page = Number(url.searchParams.get('page') ?? 1);
  const ids = Array.from({ length: PAGE_SIZE }, (_, i) => (page - 1) * PAGE_SIZE + i + 1).filter((id) => id <= total);
  return {
    page,
    total_pages: Math.ceil(total / PAGE_SIZE),
    total_results: total,
    results: ids.map((id) => ({
      id,
      title: `Movie ${id}`,
      overview: `The story of movie ${id}.`,
      release_date: '2024-05-01',
      poster_path: `/poster-${id}.jpg`,
      vote_average: 7.5,
    })),
  };
}

/** Dutch has its own titles; every other language falls back to the English ones. */
function details(id: number, language: string) {
  const dutch = language.startsWith('nl');
  return {
    title: dutch ? `Film ${id}` : '',
    overview: dutch ? `Het verhaal van film ${id}.` : '',
    images: { posters: [], logos: [] },
    credits: {
      cast: [{ name: `Actor ${id}`, character: `Hero ${id}`, profile_path: null, order: 0 }],
      crew: [{ name: `Director ${id}`, job: 'Director' }],
    },
    genres: [{ id: 35, name: dutch ? 'Komedie' : 'Comedy' }],
    origin_country: ['US'],
    original_language: 'en',
    release_dates: {
      results: [
        { iso_3166_1: 'US', release_dates: [{ certification: 'PG-13', type: 3 }] },
        { iso_3166_1: 'NL', release_dates: [{ certification: '12', type: 3 }] },
      ],
    },
    'watch/providers': watchProviders(),
  };
}

/** Every movie streams on both services everywhere, so a Match shows only the ones the Host picked. */
function watchProviders() {
  return {
    results: Object.fromEntries(
      ['BE', 'NL', 'US'].map((region) => [
        region,
        {
          flatrate: [
            { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priority: 1 },
            { provider_id: 337, provider_name: 'Disney Plus', logo_path: null, display_priority: 2 },
          ],
        },
      ]),
    ),
  };
}

const certification = (certification: string, order: number) => ({ certification, meaning: certification, order });

const routes: Record<string, (url: URL) => unknown> = {
  '/discover/movie': discover,
  '/watch/providers/regions': () => ({
    results: [
      { iso_3166_1: 'BE', english_name: 'Belgium' },
      { iso_3166_1: 'NL', english_name: 'Netherlands' },
      { iso_3166_1: 'US', english_name: 'United States' },
    ],
  }),
  '/watch/providers/movie': (url) => {
    const region = url.searchParams.get('watch_region') ?? '';
    return {
      results: [
        { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priorities: { [region]: 1 } },
        { provider_id: 337, provider_name: 'Disney Plus', logo_path: null, display_priorities: { [region]: 2 } },
      ],
    };
  },
  '/configuration/languages': () => [
    { iso_639_1: 'en', english_name: 'English', name: 'English' },
    { iso_639_1: 'nl', english_name: 'Dutch', name: 'Nederlands' },
  ],
  '/configuration/primary_translations': () => ['en-US', 'nl-NL'],
  '/certification/movie/list': () => ({
    certifications: {
      US: [certification('G', 1), certification('PG', 2), certification('PG-13', 3)],
      NL: [certification('AL', 1), certification('6', 2), certification('12', 3)],
    },
  }),
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  if (url.pathname === '/health') return send(res, 200, { ok: true });
  if (!req.headers.authorization?.startsWith('Bearer ')) return send(res, 401, { status_message: 'No token' });

  const path = url.pathname.replace(/^\/3/, '');
  if (/^\/movie\/\d+\/watch\/providers$/.test(path)) return send(res, 200, watchProviders());
  const movie = path.match(/^\/movie\/(\d+)$/);
  if (movie) return send(res, 200, details(Number(movie[1]), url.searchParams.get('language') ?? 'en-US'));
  const route = routes[path];
  if (route) return send(res, 200, route(url));
  send(res, 404, { status_message: `The fake TMDB has no ${path}` });
}).listen(PORT, '127.0.0.1', () => console.log(`Fake TMDB on http://127.0.0.1:${PORT}`));
