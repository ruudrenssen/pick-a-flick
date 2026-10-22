import { waitFor } from '@solidjs/testing-library';
import { afterEach, describe, expect, it } from 'vitest';
import { language, normalizeLanguage, setFallbackChains, setLanguage, t } from '../src/i18n';

describe('normalizeLanguage', () => {
  it('turns browser codes into TMDB codes', () => {
    expect(normalizeLanguage('nl-nl')).toBe('nl-NL');
    expect(normalizeLanguage('pt_BR')).toBe('pt-BR');
    expect(normalizeLanguage('NL')).toBe('nl');
    expect(normalizeLanguage('klingon')).toBeNull();
    expect(normalizeLanguage(undefined)).toBeNull();
  });
});

describe('t', () => {
  afterEach(() => setLanguage('en-US'));

  it('fills in placeholders', () => {
    expect(t('session.code', { code: 'ABCD' })).toBe('Session code: ABCD');
  });

  it('uses the chosen language once its file has loaded', async () => {
    setLanguage('nl-NL');
    expect(language()).toBe('nl-NL');
    await waitFor(() => expect(t('home.create')).toBe('Sessie aanmaken'));
  });

  it("follows the API's fallback chain to a related language", async () => {
    setFallbackChains({ fy: ['nl', 'en-US'] });
    setLanguage('fy');
    await waitFor(() => expect(t('home.create')).toBe('Sessie aanmaken'));
  });

  it('falls back to English when no language in the chain has the label', () => {
    setLanguage('de-DE');
    expect(t('home.create')).toBe('Create a session');
  });

  it('remembers the choice on this device', () => {
    setLanguage('nl');
    expect(localStorage.getItem('pick-a-flick:language')).toBe('nl');
  });
});
