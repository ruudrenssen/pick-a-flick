import { Show } from 'solid-js';
import { baseLanguage, language } from '../i18n';

import styles from './Title.module.css'

export type TitleImage = {
  avif: string;
  webp: string;
  width: number;
  height: number;
};

export type TitleArt = TitleImage & {
  /** Lettering that needs no translation, such as the app's name. */
  anyLanguage?: boolean;
  /** Lettering drawn in other languages, by base language code (nl, de, ...). */
  localized?: Record<string, TitleImage>;
};

/** The lettering to show in a language: its own drawing, the English one, or none. */
export function titleImage(art: TitleArt | undefined, lang: string): TitleImage | undefined {
  if (!art) return undefined;
  const base = baseLanguage(lang);
  const localized = art.localized?.[base];
  if (localized) return localized;
  return art.anyLanguage || base === 'en' ? art : undefined;
}

/**
 * A screen's poster title. Lettering is artwork drawn in English and, for some
 * titles, other languages; a language without its own drawing gets the
 * translated text instead. Either way the heading's accessible name is the
 * translated text.
 */
export function Title(props: { text: string; art?: TitleArt }) {
  const art = () => titleImage(props.art, language());
  return (
    <h1 class={styles['title']}>
      <Show when={art()} fallback={props.text}>
        {(art) => (
          <picture class={styles['title-gfx']}>
            <source type="image/avif" srcset={art().avif} />
            <img src={art().webp} alt={props.text} />
          </picture>
        )}
      </Show>
    </h1>
  );
}
