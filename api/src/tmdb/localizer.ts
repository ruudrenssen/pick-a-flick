import type { Redis } from 'ioredis';
import type { Movie } from '../domain/session.js';
import { DEFAULT_LANGUAGE, fallbackChain } from '../i18n/language.js';
import type { MovieSource, MovieTranslation } from './client.js';

const CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Shows a movie in a Member's language. The Movie Pool is stored in English;
 * every other language is fetched from TMDB on first use and cached in Redis.
 * Fields TMDB has no translation for fall back along the language's chain,
 * ending in the stored English text.
 */
export class MovieLocalizer {
  constructor(
    private readonly source: Pick<MovieSource, 'translate'>,
    private readonly redis: Redis,
  ) {}

  async localize(movie: Movie, language: string): Promise<Movie> {
    let title: string | undefined;
    let overview: string | undefined;
    for (const lang of fallbackChain(language)) {
      if (lang === DEFAULT_LANGUAGE) break;
      const translation = await this.translation(movie.id, lang);
      title ||= translation?.title || undefined;
      overview ||= translation?.overview || undefined;
      if (title && overview) break;
    }
    return { ...movie, title: title ?? movie.title, overview: overview ?? movie.overview };
  }

  async localizeAll<T extends Movie | null>(movies: T[], language: string): Promise<T[]> {
    return Promise.all(movies.map((m) => (m ? this.localize(m, language) : m) as Promise<T>));
  }

  private async translation(movieId: number, language: string): Promise<MovieTranslation | null> {
    const key = `movie:${movieId}:${language}`;
    const cached = await this.redis.get(key);
    if (cached) return JSON.parse(cached) as MovieTranslation;
    try {
      const translation = await this.source.translate(movieId, language);
      await this.redis.set(key, JSON.stringify(translation), 'EX', CACHE_TTL_SECONDS);
      return translation;
    } catch {
      // A missing translation must never block voting: show the English text instead.
      return null;
    }
  }
}
