// App labels in every TMDB language. English (en.json) is the source of
// truth and always loaded; other languages are JSON files in ./locales named
// by language code (`nl`, `pt-BR`), loaded on demand. A label missing in the
// chosen language falls back along the chain the API defines for it
// (GET /catalog/languages), ending in English.
import { createEffect, createRoot, createSignal } from 'solid-js';
import en from './locales/en.json';

export type MessageKey = keyof typeof en;
type Messages = Partial<Record<MessageKey, string>>;

const STORAGE_KEY = 'pick-a-flick:language';
const LANGUAGE = /^[a-z]{2}(-[A-Z]{2})?$/;
export const DEFAULT_LANGUAGE = 'en-US';

const files = import.meta.glob<Messages>(['./locales/*.json', '!./locales/en.json'], { import: 'default' });
const fileFor = (code: string) => files[`./locales/${code}.json`];

/** Turns `nl`, `nl-nl` or `nl_NL` into TMDB's `nl-NL` form, or null when it can't. */
export function normalizeLanguage(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const [lang, region] = raw.replace('_', '-').split('-');
  const code = region ? `${lang.toLowerCase()}-${region.toUpperCase()}` : lang.toLowerCase();
  return LANGUAGE.test(code) ? code : null;
}

/** Used until the API has told us the real chains: region, base, English. */
export function defaultChain(language: string): string[] {
  const base = language.split('-')[0];
  return [...new Set([language, base, DEFAULT_LANGUAGE])];
}

function initialLanguage(): string {
  try {
    const saved = normalizeLanguage(localStorage.getItem(STORAGE_KEY));
    if (saved) return saved;
  } catch {
    // Storage can be blocked; the browser language still works.
  }
  return normalizeLanguage(globalThis.navigator?.language) ?? DEFAULT_LANGUAGE;
}

const state = createRoot(() => {
  const [language, setLanguageSignal] = createSignal(initialLanguage());
  const [chains, setChains] = createSignal<Record<string, string[]>>({});
  const [loaded, setLoaded] = createSignal<Record<string, Messages>>({});

  const chain = () => {
    const tail = chains()[language()] ?? defaultChain(language()).slice(1);
    return [language(), ...tail];
  };

  // Load every file the current chain can use; English is bundled already.
  createEffect(() => {
    for (const code of chain()) {
      const load = fileFor(code);
      if (!load || loaded()[code]) continue;
      void load().then((messages) => setLoaded((all) => ({ ...all, [code]: messages })));
    }
  });

  createEffect(() => {
    document.documentElement.lang = language();
  });

  return { language, setLanguageSignal, chain, loaded, setChains };
});

export const language = state.language;

export function setLanguage(code: string): void {
  state.setLanguageSignal(code);
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Not remembered on this device, but still used for this visit.
  }
}

/** Feeds in the fallback chains from GET /catalog/languages. */
export function setFallbackChains(chains: Record<string, string[]>): void {
  state.setChains(chains);
}

/** The label for `key` in the current language, with `{name}` placeholders filled in. */
export function t(key: MessageKey, params: Record<string, string | number> = {}): string {
  let text: string = en[key];
  for (const code of state.chain()) {
    const found = state.loaded()[code]?.[key];
    if (found) {
      text = found;
      break;
    }
  }
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}
