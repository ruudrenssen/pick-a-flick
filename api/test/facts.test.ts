import { describe, expect, it } from 'vitest';
import { toFacts } from '../src/tmdb/client.js';

describe('toFacts', () => {
  it('takes genre names, countries of origin and the original language', () => {
    expect(
      toFacts({
        genres: [{ id: 35, name: 'Komedie' }, { id: 12, name: 'Avontuur' }],
        origin_country: ['US', 'GB'],
        production_countries: [{ iso_3166_1: 'CA' }],
        original_language: 'en',
      }),
    ).toEqual({ genres: ['Komedie', 'Avontuur'], originCountries: ['US', 'GB'], originalLanguage: 'en' });
  });

  it('falls back to the production countries when TMDB has no origin country', () => {
    expect(toFacts({ origin_country: [], production_countries: [{ iso_3166_1: 'FR' }, { iso_3166_1: 'FR' }] }).originCountries).toEqual(['FR']);
  });

  it('is empty when TMDB sends nothing, and treats `xx` as no language', () => {
    expect(toFacts({})).toEqual({ genres: [], originCountries: [], originalLanguage: null });
    expect(toFacts({ original_language: 'xx' }).originalLanguage).toBeNull();
  });
});
