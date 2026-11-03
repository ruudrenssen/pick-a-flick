import type { Movie, Settings } from '../src/domain/session.js';
import { BATCH_SIZE, type Credits, type MovieFacts, type MovieBatch, type MovieDetails, type MovieImage, type MovieSource } from '../src/tmdb/client.js';

export function movie(id: number): Movie {
  return { id, title: `Movie ${id}`, overview: '', releaseDate: null, posterUrl: null, voteAverage: 7 };
}

/** Pretends TMDB has `total` movies with ids 1..total, most popular first. */
export class FakeMovieSource implements MovieSource {
  calls: Array<{ settings: Settings; offset: number }> = [];

  constructor(private readonly total = 600) {}

  async discover(settings: Settings, offset: number, count = BATCH_SIZE): Promise<MovieBatch> {
    this.calls.push({ settings, offset });
    const end = Math.min(offset + count, this.total);
    const movies = Array.from({ length: Math.max(end - offset, 0) }, (_, i) => movie(offset + i + 1));
    return { movies, nextOffset: end, exhausted: end >= this.total };
  }

  /** Movie ids that stream on none of the Session's services. */
  unavailable = new Set<number>();
  serviceCalls: number[] = [];

  async services(movieId: number, settings: Pick<Settings, 'region' | 'providers'>) {
    this.serviceCalls.push(movieId);
    if (this.unavailable.has(movieId)) return [];
    const own = this.streaming.get(movieId)?.[settings.region];
    if (own) return own.filter((s) => settings.providers.includes(s.id));
    return settings.providers.slice(0, 1).map((id) => ({ id, name: `Service ${id}`, logoUrl: null }));
  }

  async regions() {
    return [{ code: 'NL', name: 'Netherlands' }];
  }

  async languages() {
    return [
      { code: 'pt', englishName: 'Portuguese', nativeName: 'Português' },
      { code: 'nl', englishName: 'Dutch', nativeName: 'Nederlands' },
      { code: 'pt-BR', englishName: 'Portuguese', nativeName: 'Português' },
    ];
  }

  translations = new Map<string, { title: string; overview: string }>();
  images = new Map<number, Pick<MovieDetails, 'posters' | 'logos'>>();
  credits = new Map<number, Credits>();
  facts = new Map<number, MovieFacts>();
  /** Age certification per country, per movie id. */
  ratings = new Map<number, Record<string, string>>();
  /** Streaming services per country, per movie id. */
  streaming = new Map<number, MovieDetails['streaming']>();
  detailCalls: string[] = [];

  async details(movieId: number, language: string): Promise<MovieDetails> {
    this.detailCalls.push(`${movieId}:${language}`);
    if (language === 'xx') throw new Error('TMDB is down');
    const base = language.split('-')[0];
    // Like TMDB with include_image_language=<base>,en,null.
    const shown = (images: MovieImage[]) => images.filter((i) => [base, 'en', null].includes(i.language));
    const images = this.images.get(movieId) ?? { posters: [], logos: [] };
    return {
      ...(this.translations.get(`${movieId}:${language}`) ?? { title: '', overview: '' }),
      posters: shown(images.posters),
      logos: shown(images.logos),
      credits: this.credits.get(movieId) ?? { directors: [], writers: [], music: [], cast: [] },
      ...(this.facts.get(movieId) ?? { genres: [], originCountries: [], originalLanguage: null }),
      certifications: this.ratings.get(movieId) ?? {},
      streaming: this.streaming.get(movieId) ?? {},
    };
  }

  async certifications() {
    const cert = (certification: string, order: number) => ({ certification, meaning: `${certification} meaning`, order });
    return {
      NL: [cert('AL', 1), cert('6', 2), cert('9', 3), cert('12', 4), cert('16', 5)],
      // TMDB renamed a rating: the configured cap no longer exists, so Kids Mode must switch off.
      IN: [cert('U', 1), cert('UA 7+', 2), cert('A', 3)],
    };
  }

  async providers() {
    return [{ id: 8, name: 'Netflix', logoUrl: null }];
  }
}
