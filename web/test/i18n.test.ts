import { waitFor } from '@solidjs/testing-library';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultChain, hasLabels, languageOptions, language, normalizeLanguage, setFallbackChains, setLanguage, t } from '../src/i18n';
import { languages } from './fakeApi';
import en from '../src/i18n/locales/en.json';

describe('normalizeLanguage', () => {
  it('turns browser codes into TMDB codes', () => {
    expect(normalizeLanguage('nl-nl')).toBe('nl-NL');
    expect(normalizeLanguage('pt_BR')).toBe('pt-BR');
    expect(normalizeLanguage('NL')).toBe('nl');
    expect(normalizeLanguage('klingon')).toBeNull();
    expect(normalizeLanguage(undefined)).toBeNull();
  });
});

describe('defaultChain', () => {
  it('goes from region to base language to English, once each', () => {
    expect(defaultChain('pt-BR')).toEqual(['pt-BR', 'pt', 'en-US']);
    expect(defaultChain('nl')).toEqual(['nl', 'en-US']);
    expect(defaultChain('en-US')).toEqual(['en-US', 'en']);
  });
});

describe('hasLabels', () => {
  it('is true for English and for languages with a label file, with or without a region', () => {
    expect(hasLabels('en-GB')).toBe(true);
    expect(hasLabels('nl-BE')).toBe(true);
    expect(hasLabels('ja')).toBe(true);
    expect(hasLabels('sv')).toBe(false);
  });
});

describe('languageOptions', () => {
  it('offers one option per language, preferring the bare base code', () => {
    expect(languageOptions(languages, 'en-US').map((l) => l.code)).toEqual(['en', 'nl']);
  });

  it('keeps the selected region when it is a listed variant', () => {
    expect(languageOptions(languages, 'nl-NL').map((l) => l.code)).toEqual(['en', 'nl-NL']);
  });

  it('skips languages without labels', () => {
    const all = [
      ...languages,
      { code: 'sv', englishName: 'Swedish', nativeName: 'svenska', fallbacks: ['en-US'] },
      { code: 'sv-SE', englishName: 'Swedish', nativeName: 'svenska', fallbacks: ['sv', 'en-US'] },
    ];
    expect(languageOptions(all, 'en-US').map((l) => l.code)).toEqual(['en', 'nl']);
  });
});

describe('label files', () => {
  const files = import.meta.glob<Record<string, string>>('../src/i18n/locales/*.json', { eager: true, import: 'default' });
  const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

  it.each(['de', 'el', 'es', 'fr', 'it', 'ja', 'ko', 'nl', 'ru'])('%s has every English label with the same placeholders', (code) => {
    const messages = files[`../src/i18n/locales/${code}.json`];
    expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());
    for (const [key, text] of Object.entries(en)) expect(placeholders(messages[key]), key).toEqual(placeholders(text));
  });
});

describe('t', () => {
  afterEach(() => setLanguage('en-US'));

  it('fills in placeholders', () => {
    expect(t('join.notFound', { code: 'ABCD' })).toBe(
      'There is no session with code ABCD. It may have expired.',
    );
  });

  it('uses the chosen language once its file has loaded', async () => {
    setLanguage('nl-NL');
    expect(language()).toBe('nl-NL');
    await waitFor(() => expect(t('home.create')).toBe('Nieuwe sessie'));
  });

  it("follows the API's fallback chain to a related language", async () => {
    setFallbackChains({ fy: ['nl', 'en-US'] });
    setLanguage('fy');
    await waitFor(() => expect(t('home.create')).toBe('Nieuwe sessie'));
  });

  it('falls back to English when no language in the chain has the label', () => {
    setLanguage('sv-SE');
    expect(t('home.create')).toBe('Create a session');
  });

  it('leaves an unknown placeholder as it is', () => {
    expect(t('join.notFound')).toBe('There is no session with code {code}. It may have expired.');
  });

  it('sets the page language for screen readers and fonts', () => {
    setLanguage('nl-NL');
    expect(document.documentElement.lang).toBe('nl-NL');
  });

  it('remembers the choice on this device', () => {
    setLanguage('nl');
    expect(localStorage.getItem('pick-a-flick:language')).toBe('nl');
  });
});
