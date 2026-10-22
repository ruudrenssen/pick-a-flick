/** The language every Session's Movie Pool is loaded in, and the last fallback. */
export const DEFAULT_LANGUAGE = 'en-US';

/** ISO 639-1 language, optionally with an ISO 3166-1 region, as TMDB uses them. */
export const LANGUAGE_PATTERN = '^[a-z]{2}(-[A-Z]{2})?$';

/**
 * Languages whose speakers read a related language far better than English,
 * tried before English. Keys and values are ISO 639-1 base languages.
 */
export const RELATED_LANGUAGE: Record<string, string> = {
  af: 'nl', // Afrikaans
  fy: 'nl', // Frisian
  lb: 'de', // Luxembourgish
  nn: 'nb', // Norwegian Nynorsk
  no: 'nb', // Norwegian
  ca: 'es', // Catalan
  gl: 'es', // Galician
  eu: 'es', // Basque
  be: 'ru', // Belarusian
  kk: 'ru', // Kazakh
};

/**
 * The languages to try, most specific first, always ending in English.
 * `pt-BR` → `pt-BR`, `pt`, `en-US`; `ca-ES` → `ca-ES`, `ca`, `es`, `en-US`.
 */
export function fallbackChain(language: string): string[] {
  const chain = [language];
  let next: string | undefined = language.split('-')[0];
  while (next) {
    if (!chain.includes(next)) chain.push(next);
    next = RELATED_LANGUAGE[next];
  }
  if (!chain.some((l) => l.split('-')[0] === 'en')) chain.push(DEFAULT_LANGUAGE);
  return chain;
}
