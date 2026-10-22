import type { Movie, Settings } from '../src/domain/session.js';
import { BATCH_SIZE, type MovieBatch, type MovieSource } from '../src/tmdb/client.js';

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
  translateCalls: string[] = [];

  async translate(movieId: number, language: string) {
    this.translateCalls.push(`${movieId}:${language}`);
    if (language === 'xx') throw new Error('TMDB is down');
    return this.translations.get(`${movieId}:${language}`) ?? { title: '', overview: '' };
  }

  logoSets = new Map<number, Array<{ language: string | null; url: string }>>();
  logoCalls: number[] = [];

  async logos(movieId: number) {
    this.logoCalls.push(movieId);
    return this.logoSets.get(movieId) ?? [];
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
