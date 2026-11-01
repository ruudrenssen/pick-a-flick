// App labels in every TMDB language. English (en.json) is the source of
// truth and always loaded; other languages are JSON files in /locales (repo root) named
// by language code (`nl`, `pt-BR`), loaded on demand. A label missing in the
// chosen language falls back along the chain the API defines for it
// (GET /catalog/languages), ending in English.
import { createEffect, createRoot, createSignal } from 'solid-js';
import en from '../../../locales/en.json';
import type { Language } from '../api/client';

export type MessageKey = keyof typeof en;
type Messages = Partial<Record<MessageKey, string>>;

// The Japanese and Korean @font-face rules are hundreds of slices, too much CSS
// to ship to everyone, so they load with the language.
const cjkFonts: Record<string, () => Promise<unknown>> = {
  ja: () => import('../styles/fonts-jp.css'),
  ko: () => import('../styles/fonts-kr.css'),
};

const STORAGE_KEY = 'pick-a-flick:language';
const LANGUAGE = /^[a-z]{2}(-[A-Z]{2})?$/;
export const DEFAULT_LANGUAGE = 'en-US';

const files = import.meta.glob<Messages>(['../../../locales/*.json', '!../../../locales/en.json'], { import: 'default' });
const fileFor = (code: string) => files[`../../../locales/${code}.json`];

/** The language without its region: `nl` for `nl-NL`. */
export const baseLanguage = (code: string) => code.split('-')[0];

/** True when `code` (or its base language) has app labels: English is bundled, the rest need a file. */
export function hasLabels(code: string): boolean {
  const base = baseLanguage(code);
  return base === 'en' || fileFor(base) !== undefined;
}

/**
 * One option per language that has labels. TMDB lists regional variants
 * (`nl`, `nl-NL`, `en`, `en-US`, …) for the same language, so this collapses each
 * group to a single option: the bare base code, unless the user's current
 * selection is itself a listed variant, in which case that region is kept.
 */
export function languageOptions(languages: Language[], current: string): Language[] {
  const byBase = new Map<string, Language>();
  for (const l of languages.filter((l) => hasLabels(l.code))) {
    const base = baseLanguage(l.code);
    const prev = byBase.get(base);
    if (!prev || prev.code.includes('-')) byBase.set(base, l);
  }
  const currentMatch = languages.find((l) => l.code === current);
  if (currentMatch && hasLabels(current)) byBase.set(baseLanguage(current), currentMatch);
  return [...byBase.values()];
}

/** Turns `nl`, `nl-nl` or `nl_NL` into TMDB's `nl-NL` form, or null when it can't. */
export function normalizeLanguage(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const [lang, region] = raw.replace('_', '-').split('-');
  const code = region ? `${lang.toLowerCase()}-${region.toUpperCase()}` : lang.toLowerCase();
  return LANGUAGE.test(code) ? code : null;
}

/** Used until the API has told us the real chains: region, base, English. */
export function defaultChain(language: string): string[] {
  return [...new Set([language, baseLanguage(language), DEFAULT_LANGUAGE])];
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
    void cjkFonts[baseLanguage(language())]?.();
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
