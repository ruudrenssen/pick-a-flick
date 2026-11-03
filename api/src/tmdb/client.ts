import { DomainError } from '../domain/errors.js';
import type { Movie, Provider, Settings } from '../domain/session.js';
import { DEFAULT_LANGUAGE } from '../i18n/language.js';
import { KIDS_MAX_CERTIFICATION } from './kids.js';

export const BATCH_SIZE = 250;
const TMDB_PAGE_SIZE = 20;
const TMDB_MAX_PAGE = 500;
/** How many of a service's top movies are checked before it counts as rent or buy only. */
const FLATRATE_SAMPLE = 3;
/** Services checked in parallel, to stay well under TMDB's rate limit. */
const PROVIDER_CHECKS_AT_ONCE = 10;
// w780 covers a full phone-width poster on 2x screens.
const IMAGE_BASE = 'https://image.tmdb.org/t/p/w780';
// Logos show at most about 18rem wide, so w500 is sharp on 3x screens.
export const LOGO_BASE = 'https://image.tmdb.org/t/p/w500';
// Cast portraits show small, so w185 is plenty.
const PROFILE_BASE = 'https://image.tmdb.org/t/p/w185';
/** The top billed actors; the rest of a cast list is extras. */
export const CAST_SIZE = 12;
const WRITER_JOBS = ['Screenplay', 'Novel', 'Writer'];
const MUSIC_JOBS = ['Original Music Composer', 'Music', 'Composer'];

export interface MovieBatch {
  movies: Movie[];
  /** Where the next batch starts in TMDB's result list. */
  nextOffset: number;
  /** True when TMDB has nothing after this batch. */
  exhausted: boolean;
}

export interface Region {
  code: string;
  name: string;
}

export type { Provider };

export interface Language {
  /** `nl` or `nl-NL`. */
  code: string;
  englishName: string;
  /** The name in the language itself, empty when TMDB has none. */
  nativeName: string;
}

export interface MovieTranslation {
  /** Empty when TMDB has no translation for this language. */
  title: string;
  overview: string;
}

export interface MovieImage {
  /** ISO 639-1 language of the image's text, null for an image without text. */
  language: string | null;
  url: string;
  /** TMDB's vote average for the image. */
  score: number;
  voteCount: number;
}

export interface CastMember {
  name: string;
  character: string;
  profileUrl: string | null;
}

/** Who made the movie. Each crew list holds names in TMDB's order, without duplicates. */
export interface Credits {
  directors: string[];
  /** Screenplay, Novel and Writer credits. */
  writers: string[];
  /** Composers. */
  music: string[];
  /** The top billed actors, in billing order. */
  cast: CastMember[];
}

/** Where a movie comes from and what kind it is. */
export interface MovieFacts {
  /** Genre names, translated by TMDB into the requested language. */
  genres: string[];
  /** ISO 3166-1 codes of the countries the movie comes from. */
  originCountries: string[];
  /** ISO 639-1 code of the language it was made in, null when TMDB has none. */
  originalLanguage: string | null;
}

/** A movie in one language, with its images in that language, English and without text. */
export interface MovieDetails extends MovieTranslation, MovieFacts {
  posters: MovieImage[];
  logos: MovieImage[];
  credits: Credits;
  /** Age certification per ISO 3166-1 country, only for countries that have one. */
  certifications: Record<string, string>;
  /** The subscription services it streams on per ISO 3166-1 country, in TMDB's display order. */
  streaming: Record<string, Provider[]>;
}

export interface Certification {
  certification: string;
  meaning: string;
  order: number;
}

/** Everything the API needs from TMDB. Tests swap in a fake. */
export interface MovieSource {
  /** Callers check Kids Mode support first (see KidsRatings). */
  discover(settings: Settings, offset: number, count?: number): Promise<MovieBatch>;
  regions(): Promise<Region[]>;
  providers(region: string): Promise<Provider[]>;
  /** TMDB's languages plus its regional variants (primary translations). */
  languages(): Promise<Language[]>;
  /**
   * A movie's title and overview in one language, plus its posters and logos
   * in that language, in English and without text, its cast and crew, its
   * genres, countries of origin and original language, its age
   * certification per country and where it streams per country.
   */
  details(movieId: number, language: string): Promise<MovieDetails>;
  /** TMDB's movie certifications per country, in `order`. */
  certifications(): Promise<Record<string, Certification[]>>;
}

interface DiscoverResponse {
  page: number;
  total_pages: number;
  total_results: number;
  results: Array<{
    id: number;
    title: string;
    overview: string;
    release_date?: string;
    poster_path: string | null;
    vote_average: number;
  }>;
}

export class TmdbClient implements MovieSource {
  private regionCache?: Region[];
  private providerCache = new Map<string, Provider[]>();
  private certificationCache?: Record<string, Certification[]>;
  private languageCache?: Language[];

  constructor(
    private readonly token: string,
    private readonly baseUrl = 'https://api.themoviedb.org/3',
  ) {}

  async discover(settings: Settings, offset: number, count = BATCH_SIZE): Promise<MovieBatch> {
    const movies: Movie[] = [];
    let page = Math.floor(offset / TMDB_PAGE_SIZE) + 1;
    let skip = offset % TMDB_PAGE_SIZE;
    let consumed = offset;
    let available = Infinity;

    while (movies.length < count && consumed < available) {
      const data = await this.get<DiscoverResponse>('/discover/movie', discoverParams(settings, page));
      available = Math.min(data.total_results, TMDB_MAX_PAGE * TMDB_PAGE_SIZE);
      if (data.results.length === 0) {
        available = consumed;
        break;
      }
      // Discover's provider filter is not to be trusted on its own: its index
      // lags behind and it does not tie `flatrate` to the chosen services, so
      // it lets through movies that only rent there or have left the service.
      // Every movie is checked against its own watch providers, the same data
      // the Match shows.
      const candidates = data.results.slice(skip);
      const services = await Promise.all(candidates.map((r) => this.servicesFor(r.id, settings)));
      for (let i = 0; i < candidates.length && movies.length < count; i++) {
        consumed++;
        if (services[i].length > 0) movies.push({ ...toMovie(candidates[i]), services: services[i] });
      }
      page++;
      skip = 0;
    }
    return { movies, nextOffset: consumed, exhausted: consumed >= available };
  }

  /**
   * Whether a service streams any movie by subscription in a region. Discover
   * alone cannot tell (it lets rent-only stores through), so its most popular
   * hits are checked against their own watch providers.
   */
  private async hasFlatrate(providerId: number, region: string): Promise<boolean> {
    const settings = { region, providers: [providerId], kidsMode: false, shuffle: false };
    const data = await this.get<DiscoverResponse>('/discover/movie', discoverParams(settings, 1));
    for (const result of data.results.slice(0, FLATRATE_SAMPLE)) {
      if ((await this.servicesFor(result.id, settings)).length > 0) return true;
    }
    return false;
  }

  /** The Session's services this movie streams on by subscription in the Session's region. */
  private async servicesFor(movieId: number, settings: Pick<Settings, 'region' | 'providers'>): Promise<Provider[]> {
    const data = await this.get<TmdbWatchProviders>(`/movie/${movieId}/watch/providers`, {});
    return (toStreaming(data)[settings.region] ?? []).filter((s) => settings.providers.includes(s.id));
  }

  async regions(): Promise<Region[]> {
    if (!this.regionCache) {
      const data = await this.get<{ results: Array<{ iso_3166_1: string; english_name: string }> }>(
        '/watch/providers/regions',
        {},
      );
      this.regionCache = data.results
        .map((r) => ({ code: r.iso_3166_1, name: r.english_name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
    return this.regionCache;
  }

  async providers(region: string): Promise<Provider[]> {
    let cached = this.providerCache.get(region);
    if (!cached) {
      const data = await this.get<{
        results: Array<{ provider_id: number; provider_name: string; logo_path: string | null; display_priorities?: Record<string, number> }>;
      }>('/watch/providers/movie', { watch_region: region });
      const all = data.results
        .sort((a, b) => (a.display_priorities?.[region] ?? 999) - (b.display_priorities?.[region] ?? 999))
        .map((p) => ({
          id: p.provider_id,
          name: p.provider_name,
          logoUrl: p.logo_path ? `${IMAGE_BASE}${p.logo_path}` : null,
        }));
      // TMDB lists rent and buy stores too; a Session only picks subscription services.
      const subscription = await mapLimited(all, PROVIDER_CHECKS_AT_ONCE, (p) => this.hasFlatrate(p.id, region));
      cached = all.filter((_, i) => subscription[i]);
      this.providerCache.set(region, cached);
    }
    return cached;
  }

  async languages(): Promise<Language[]> {
    if (!this.languageCache) {
      const [languages, variants] = await Promise.all([
        this.get<Array<{ iso_639_1: string; english_name: string; name: string }>>('/configuration/languages', {}),
        this.get<string[]>('/configuration/primary_translations', {}),
      ]);
      // `xx` is TMDB's "no language".
      const base = new Map(
        languages
          .filter((l) => l.iso_639_1 !== 'xx')
          .map((l) => [l.iso_639_1, { englishName: l.english_name, nativeName: l.name }]),
      );
      this.languageCache = [
        ...[...base].map(([code, names]) => ({ code, ...names })),
        ...variants
          .filter((code) => base.has(code.split('-')[0]))
          .map((code) => ({ code, ...base.get(code.split('-')[0])! })),
      ];
    }
    return this.languageCache;
  }

  async details(movieId: number, language: string): Promise<MovieDetails> {
    type Image = { iso_639_1: string | null; file_path: string; vote_average: number; vote_count: number };
    const data = await this.get<{
      title?: string;
      overview?: string;
      images?: { posters?: Image[]; logos?: Image[] };
      credits?: TmdbCredits;
      release_dates?: TmdbReleaseDates;
      'watch/providers'?: TmdbWatchProviders;
    } & TmdbFacts>(`/movie/${movieId}`, {
      language,
      append_to_response: 'images,credits,release_dates,watch/providers',
      // Without this TMDB only appends images in `language` itself.
      include_image_language: [...new Set([language.split('-')[0], 'en', 'null'])].join(','),
    });
    const toImages = (images: Image[] | undefined, base: string) =>
      (images ?? []).map((i) => ({
        language: i.iso_639_1 || null,
        url: `${base}${i.file_path}`,
        score: i.vote_average,
        voteCount: i.vote_count,
      }));
    return {
      title: data.title ?? '',
      overview: data.overview ?? '',
      posters: toImages(data.images?.posters, IMAGE_BASE),
      logos: toImages(data.images?.logos, LOGO_BASE),
      credits: toCredits(data.credits),
      ...toFacts(data),
      certifications: toCertifications(data.release_dates),
      streaming: toStreaming(data['watch/providers']),
    };
  }

  async certifications(): Promise<Record<string, Certification[]>> {
    if (!this.certificationCache) {
      const data = await this.get<{ certifications: Record<string, Certification[]> }>(
        '/certification/movie/list',
        {},
      );
      this.certificationCache = Object.fromEntries(
        Object.entries(data.certifications).map(([country, list]) => [
          country,
          [...list].sort((a, b) => a.order - b.order),
        ]),
      );
    }
    return this.certificationCache;
  }

  private async get<T>(path: string, params: Record<string, string>): Promise<T> {
    const url = new URL(this.baseUrl + path);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${this.token}`, Accept: 'application/json' },
      });
    } catch (cause) {
      throw new DomainError('upstream', `Could not reach TMDB: ${(cause as Error).message}`);
    }
    if (!response.ok) {
      throw new DomainError('upstream', `TMDB ${path} failed with ${response.status}: ${await response.text()}`);
    }
    return (await response.json()) as T;
  }
}

interface TmdbCredits {
  cast?: Array<{ name: string; character?: string; profile_path: string | null; order: number }>;
  crew?: Array<{ name: string; job: string }>;
}

export function toCredits(credits: TmdbCredits | undefined): Credits {
  const crew = (jobs: string[]) => [
    ...new Set((credits?.crew ?? []).filter((c) => jobs.includes(c.job)).map((c) => c.name)),
  ];
  return {
    directors: crew(['Director']),
    writers: crew(WRITER_JOBS),
    music: crew(MUSIC_JOBS),
    cast: [...(credits?.cast ?? [])]
      .sort((a, b) => a.order - b.order)
      .slice(0, CAST_SIZE)
      .map((c) => ({
        name: c.name,
        character: c.character ?? '',
        profileUrl: c.profile_path ? `${PROFILE_BASE}${c.profile_path}` : null,
      })),
  };
}

interface TmdbFacts {
  genres?: Array<{ id: number; name: string }>;
  origin_country?: string[];
  production_countries?: Array<{ iso_3166_1: string }>;
  original_language?: string;
}

export function toFacts(data: TmdbFacts): MovieFacts {
  const origin = data.origin_country ?? [];
  // Older entries have no origin_country; where it was made is the next best answer.
  const countries = origin.length > 0 ? origin : (data.production_countries ?? []).map((c) => c.iso_3166_1);
  return {
    genres: (data.genres ?? []).map((g) => g.name).filter(Boolean),
    originCountries: [...new Set(countries)],
    // `xx` is TMDB's "no language".
    originalLanguage: data.original_language && data.original_language !== 'xx' ? data.original_language : null,
  };
}

interface TmdbReleaseDates {
  results?: Array<{ iso_3166_1: string; release_dates?: Array<{ certification?: string; type: number }> }>;
}

// TMDB release types: 1 premiere, 2 limited theatrical, 3 theatrical, 4 digital, 5 physical, 6 TV.
const THEATRICAL = 3;

/** One certification per country: the theatrical release's, else the earliest release type that has one. */
export function toCertifications(data: TmdbReleaseDates | undefined): Record<string, string> {
  const certifications: Record<string, string> = {};
  for (const country of data?.results ?? []) {
    const [first] = (country.release_dates ?? [])
      .filter((r) => r.certification?.trim())
      .sort((a, b) => Number(b.type === THEATRICAL) - Number(a.type === THEATRICAL) || a.type - b.type);
    if (first) certifications[country.iso_3166_1] = first.certification!.trim();
  }
  return certifications;
}

interface TmdbWatchProviders {
  results?: Record<
    string,
    { flatrate?: Array<{ provider_id: number; provider_name: string; logo_path: string | null; display_priority?: number }> }
  >;
}

/**
 * The subscription (`flatrate`) services per country, which is what Session
 * Settings pick movies by. Rent, buy and free-with-ads offers are left out.
 */
export function toStreaming(data: TmdbWatchProviders | undefined): Record<string, Provider[]> {
  const streaming: Record<string, Provider[]> = {};
  for (const [country, offers] of Object.entries(data?.results ?? {})) {
    const services = [...(offers.flatrate ?? [])]
      .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
      .map((p) => ({ id: p.provider_id, name: p.provider_name, logoUrl: p.logo_path ? `${IMAGE_BASE}${p.logo_path}` : null }));
    if (services.length > 0) streaming[country] = services;
  }
  return streaming;
}

/** `fn` over every item, at most `limit` at a time, results in item order. */
async function mapLimited<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function discoverParams(settings: Settings, page: number): Record<string, string> {
  const params: Record<string, string> = {
    page: String(page),
    language: DEFAULT_LANGUAGE,
    sort_by: 'popularity.desc',
    include_adult: 'false',
    watch_region: settings.region,
    // `|` means "on any of these services".
    with_watch_providers: settings.providers.join('|'),
    with_watch_monetization_types: 'flatrate',
  };
  if (settings.kidsMode) {
    params.certification_country = settings.region;
    params['certification.lte'] = KIDS_MAX_CERTIFICATION[settings.region];
  }
  return params;
}

function toMovie(result: DiscoverResponse['results'][number]): Movie {
  return {
    id: result.id,
    title: result.title,
    overview: result.overview,
    releaseDate: result.release_date || null,
    posterUrl: result.poster_path ? `${IMAGE_BASE}${result.poster_path}` : null,
    voteAverage: result.vote_average,
  };
}
