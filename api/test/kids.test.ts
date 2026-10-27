import { describe, expect, it, vi } from 'vitest';
import { KIDS_MAX_CERTIFICATION, KidsRatings } from '../src/tmdb/kids.js';

const cert = (certification: string, order: number) => ({ certification, meaning: `${certification} meaning`, order });
const settings = { region: 'NL', providers: [8], kidsMode: true, shuffle: false };

function ratings(certifications: Record<string, ReturnType<typeof cert>[]>) {
  const source = { certifications: vi.fn(async () => certifications) };
  return { kids: new KidsRatings(source), source };
}

describe('KidsRatings', () => {
  it('lists every region TMDB or the cap table knows, sorted', async () => {
    const { kids } = ratings({ ZZ: [cert('A', 1)], NL: [cert('AL', 1), cert('12', 2)] });
    const all = await kids.all();
    expect(all.map((r) => r.region)).toEqual([...new Set(['NL', 'ZZ', ...Object.keys(KIDS_MAX_CERTIFICATION)])].sort());
    expect(all.find((r) => r.region === 'ZZ')).toEqual({ region: 'ZZ', maxCertification: null, meaning: null, options: ['A'] });
  });

  it('offers no Kids Mode in a capped country TMDB has no ratings for', async () => {
    const { kids } = ratings({});
    expect((await kids.all()).find((r) => r.region === 'US')).toEqual({
      region: 'US',
      maxCertification: null,
      meaning: null,
      options: [],
    });
    expect((await kids.supported()).size).toBe(0);
  });

  it('supports only regions whose cap TMDB recognises', async () => {
    const { kids } = ratings({ NL: [cert('12', 1)], US: [cert('G', 1)] });
    expect([...(await kids.supported())]).toEqual(['NL']);
  });

  it('lets a Session without Kids Mode through without asking TMDB', async () => {
    const { kids, source } = ratings({});
    await kids.assertSupported({ ...settings, kidsMode: false, region: 'US' });
    expect(source.certifications).not.toHaveBeenCalled();
  });

  it('rejects Kids Mode where it is unavailable', async () => {
    const { kids } = ratings({ NL: [cert('12', 1)] });
    await expect(kids.assertSupported(settings)).resolves.toBeUndefined();
    await expect(kids.assertSupported({ ...settings, region: 'US' })).rejects.toMatchObject({
      code: 'bad_request',
      message: 'Kids Mode is not available for region US',
    });
  });
});
