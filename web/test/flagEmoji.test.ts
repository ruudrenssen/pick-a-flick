import { describe, expect, it } from 'vitest';
import { flagEmoji } from '../src/flagEmoji';

describe('flagEmoji', () => {
  it('turns a country code into its flag, in any case', () => {
    expect(flagEmoji('NL')).toBe('🇳🇱');
    expect(flagEmoji('us')).toBe('🇺🇸');
    expect(flagEmoji('Gb')).toBe('🇬🇧');
  });

  it('gives an empty string for anything that is not two letters A–Z', () => {
    for (const code of ['', null, undefined, 'N', 'NLD', 'N1', '12', 'É1', ' NL', 'ÄÖ']) {
      expect(flagEmoji(code)).toBe('');
    }
  });
});
