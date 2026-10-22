import { describe, expect, it } from 'vitest';
import { fallbackChain } from '../src/i18n/language.js';

describe('fallbackChain', () => {
  it('goes from region to base language to English', () => {
    expect(fallbackChain('pt-BR')).toEqual(['pt-BR', 'pt', 'en-US']);
  });

  it('skips the base step for a bare language', () => {
    expect(fallbackChain('nl')).toEqual(['nl', 'en-US']);
  });

  it('tries a related language before English', () => {
    expect(fallbackChain('ca-ES')).toEqual(['ca-ES', 'ca', 'es', 'en-US']);
    expect(fallbackChain('nn')).toEqual(['nn', 'nb', 'en-US']);
  });

  it('does not repeat English', () => {
    expect(fallbackChain('en-GB')).toEqual(['en-GB', 'en']);
    expect(fallbackChain('en-US')).toEqual(['en-US', 'en']);
  });
});
