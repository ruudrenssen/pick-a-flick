/** The language every Session's Movie Pool is loaded in, and the last fallback. */
export const DEFAULT_LANGUAGE = 'en-US';

/** ISO 639-1 language, optionally with an ISO 3166-1 region, as TMDB uses them. */
export const LANGUAGE_PATTERN = '^[a-z]{2}(-[A-Z]{2})?$';

/**
 * The languages to try, most specific first, always ending in English.
 * `pt-BR` → `pt-BR`, `pt`, `en-US`.
 */
export function fallbackChain(language: string): string[] {
  const chain = [language];
  const base = language.split('-')[0];
  if (base !== language) chain.push(base);
  if (base !== 'en') chain.push(DEFAULT_LANGUAGE);
  return chain;
}
