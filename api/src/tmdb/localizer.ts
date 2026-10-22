import type { Redis } from 'ioredis';
import type { Movie } from '../domain/session.js';
import { DEFAULT_LANGUAGE, fallbackChain } from '../i18n/language.js';
import type { MovieLogo, MovieSource, MovieTranslation } from './client.js';

/** A movie as one Member sees it. */
export type ShownMovie = Movie & { logoUrl: string | null };

const CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Shows a movie in a Member's language. The Movie Pool is stored in English;
 * every other language is fetched from TMDB on first use and cached in Redis.
 * Fields TMDB has no translation for fall back along the language's chain,
 * ending in the stored English text. The logo follows the same chain, then
 * falls back to a logo without text.
 */
export class MovieLocalizer {
  constructor(
    private readonly source: Pick<MovieSource, 'translate' | 'logos'>,
    private readonly redis: Redis,
  ) {}

  async localize(movie: Movie, language: string): Promise<ShownMovie> {
    const [text, logoUrl] = await Promise.all([this.text(movie, language), this.logoUrl(movie.id, language)]);
    return { ...movie, ...text, logoUrl };
  }

  private async text(movie: Movie, language: string): Promise<Pick<Movie, 'title' | 'overview'>> {
    let title: string | undefined;
    let overview: string | undefined;
    for (const lang of fallbackChain(language)) {
      if (lang === DEFAULT_LANGUAGE) break;
      const translation = await this.translation(movie.id, lang);
      title ||= translation?.title || undefined;
      overview ||= translation?.overview || undefined;
      if (title && overview) break;
    }
    return { title: title ?? movie.title, overview: overview ?? movie.overview };
  }

  private async logoUrl(movieId: number, language: string): Promise<string | null> {
    const logos = await this.logos(movieId);
    // A logo without text reads better than one in English, unless English is the language.
    const own = [...new Set(fallbackChain(language).map((l) => l.split('-')[0]))];
    const order = [...own.filter((l) => l !== 'en' || own[0] === 'en'), null, 'en'];
    for (const lang of order) {
      const logo = logos.find((l) => l.language === lang);
      if (logo) return logo.url;
    }
    return null;
  }

  private async logos(movieId: number): Promise<MovieLogo[]> {
    const key = `movie:${movieId}:logos`;
    const cached = await this.redis.get(key);
    if (cached) return JSON.parse(cached) as MovieLogo[];
    try {
      const logos = await this.source.logos(movieId);
      await this.redis.set(key, JSON.stringify(logos), 'EX', CACHE_TTL_SECONDS);
      return logos;
    } catch {
      // Without a logo the screen keeps its default colours.
      return [];
    }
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
