import type { Redis } from 'ioredis';
import type { Movie, Settings } from '../domain/session.js';
import { DEFAULT_LANGUAGE, fallbackChain } from '../i18n/language.js';
import type { Credits, MovieDetails, MovieFacts, MovieImage, MovieSource, Provider } from './client.js';

/** A movie as one Member sees it. */
export type ShownMovie = Movie &
  MovieFacts & {
    logoUrl: string | null;
    credits: Credits;
    /** The age certification in the Session's region, null when it has none. */
    certification: string | null;
    /** The Session's streaming services this movie streams on in the Session's region. */
    services: Provider[];
  };

const NO_CREDITS: Credits = { directors: [], writers: [], music: [], cast: [] };
const NO_FACTS: MovieFacts = { genres: [], originCountries: [], originalLanguage: null };

const CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Shows a movie in a Member's language. The Movie Pool is stored in English;
 * every language is fetched from TMDB on first use and cached in Redis.
 * Fields TMDB has no translation for fall back along the language's chain,
 * ending in the stored English text.
 *
 * Artwork comes with the Member's language: the poster prefers one without
 * text, then one in the language, then any; the logo prefers the language,
 * then English. Within each tier the best scored image wins. Cast and crew
 * come along with the Member's language too, and so do the genres, which
 * TMDB names in that language. The age certification is the one for the
 * Session's region, and so are the streaming services, narrowed to the ones
 * in the Session Settings.
 */
export class MovieLocalizer {
  constructor(
    private readonly source: Pick<MovieSource, 'details'>,
    private readonly redis: Redis,
  ) {}

  async localize(movie: Movie, language: string, settings: Pick<Settings, 'region' | 'providers'>): Promise<ShownMovie> {
    const { region } = settings;
    const own = await this.details(movie.id, language);
    const text = await this.text(movie, language, own);
    const base = language.split('-')[0];
    const posterUrl = best(own?.posters ?? [], [null, base, undefined])?.url ?? movie.posterUrl;
    // A logo without text is a last resort: the screen still takes its colours from it.
    const logoUrl = best(own?.logos ?? [], [base, 'en', null])?.url ?? null;
    const facts = own ? { genres: own.genres, originCountries: own.originCountries, originalLanguage: own.originalLanguage } : NO_FACTS;
    const certification = own?.certifications[region] ?? null;
    // The services checked when the movie joined the Movie Pool, so the Match
    // shows exactly what the movie was picked for. Older pools fall back to the details.
    const services = (movie.services ?? own?.streaming[region] ?? []).filter((s) => settings.providers.includes(s.id));
    return { ...movie, ...text, posterUrl, logoUrl, credits: own?.credits ?? NO_CREDITS, ...facts, certification, services };
  }

  private async text(
    movie: Movie,
    language: string,
    own: MovieDetails | null,
  ): Promise<Pick<Movie, 'title' | 'overview'>> {
    let title: string | undefined;
    let overview: string | undefined;
    for (const lang of fallbackChain(language)) {
      if (lang === DEFAULT_LANGUAGE) break;
      const translation = lang === language ? own : await this.details(movie.id, lang);
      title ||= translation?.title || undefined;
      overview ||= translation?.overview || undefined;
      if (title && overview) break;
    }
    return { title: title ?? movie.title, overview: overview ?? movie.overview };
  }

  private async details(movieId: number, language: string): Promise<MovieDetails | null> {
    const key = `movie:${movieId}:${language}:details`;
    const cached = await this.redis.get(key);
    // Entries cached before credits, genres, certifications or streaming existed are fetched again.
    if (cached) {
      const details = JSON.parse(cached) as MovieDetails;
      if (details.credits && details.genres && details.certifications && details.streaming) return details;
    }
    try {
      const details = await this.source.details(movieId, language);
      await this.redis.set(key, JSON.stringify(details), 'EX', CACHE_TTL_SECONDS);
      return details;
    } catch {
      // TMDB must never block voting: show the English text and the stored poster instead.
      return null;
    }
  }
}

/**
 * The best scored image in the first tier that has one. A tier is an
 * ISO 639-1 language, null for no text, or undefined for any image.
 */
function best(images: MovieImage[], tiers: Array<string | null | undefined>): MovieImage | undefined {
  for (const tier of tiers) {
    const [top] = images
      .filter((i) => tier === undefined || i.language === tier)
      .sort((a, b) => b.score - a.score || b.voteCount - a.voteCount);
    if (top) return top;
  }
  return undefined;
}
