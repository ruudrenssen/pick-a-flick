import { DomainError } from '../domain/errors.js';
import type { Settings } from '../domain/session.js';
import type { MovieSource } from './client.js';

// Highest certification allowed in Kids Mode, per country.
//
// The rule: the highest rating a child of about 12 may watch, with a parent
// where the rating requires one (GB/IE "12A"). Countries whose system has no
// such step get their general-audience rating instead. TMDB filters with
// `certification.lte`, which follows the `order` from
// https://developer.themoviedb.org/reference/certification-movie-list
//
// Every value is checked against TMDB's live list before use (see KidsRatings),
// and GET /catalog/kids-ratings shows the result with TMDB's description.
export const KIDS_MAX_CERTIFICATION: Record<string, string> = {
  AR: 'ATP',
  AT: '12',
  AU: 'PG',
  BG: 'B',
  BR: '12',
  CA: 'PG',
  CH: '12',
  CL: 'TE+7',
  CZ: '12',
  DE: '12',
  DK: '11',
  EE: 'MS-12',
  ES: '12',
  FI: 'K-12',
  FR: '12',
  GB: '12A',
  GR: 'K-12',
  HK: 'IIA',
  HU: '12',
  ID: 'SU',
  IE: '12A',
  IL: '12+',
  IN: 'UA',
  IT: '6+',
  JP: 'PG12',
  KR: '12',
  LT: 'N-7',
  LU: '12',
  LV: '12+',
  MO: 'A',
  MX: 'A',
  MY: 'U',
  NL: '12',
  NO: '12',
  NZ: 'PG',
  PH: 'PG',
  PL: '12',
  PR: 'PG',
  PT: 'M/12',
  RO: 'AP-12',
  RU: '12+',
  SE: '11',
  SG: 'PG',
  SK: '12',
  TH: 'G',
  TR: '7+',
  TW: '12+',
  UA: '12+',
  US: 'PG',
  VI: 'PG',
  ZA: '10-12PG',
};

export interface KidsRating {
  region: string;
  /** Null when Kids Mode is unavailable for this region. */
  maxCertification: string | null;
  /** TMDB's description of the cap. */
  meaning: string | null;
  /** Every certification TMDB knows for the region, lowest first. */
  options: string[];
}

/** Resolves the Kids Mode cap per region, only trusting caps TMDB recognises. */
export class KidsRatings {
  constructor(private readonly source: Pick<MovieSource, 'certifications'>) {}

  async all(): Promise<KidsRating[]> {
    const certifications = await this.source.certifications();
    const regions = new Set([...Object.keys(certifications), ...Object.keys(KIDS_MAX_CERTIFICATION)]);
    return [...regions].sort().map((region) => {
      const list = certifications[region] ?? [];
      const cap = list.find((c) => c.certification === KIDS_MAX_CERTIFICATION[region]);
      return {
        region,
        maxCertification: cap?.certification ?? null,
        meaning: cap?.meaning ?? null,
        options: list.map((c) => c.certification),
      };
    });
  }

  async supported(): Promise<Set<string>> {
    return new Set((await this.all()).filter((r) => r.maxCertification).map((r) => r.region));
  }

  async assertSupported(settings: Settings): Promise<void> {
    if (!settings.kidsMode) return;
    if (!(await this.supported()).has(settings.region)) {
      throw new DomainError('bad_request', `Kids Mode is not available for region ${settings.region}`);
    }
  }
}
