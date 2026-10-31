import { Show } from 'solid-js';
import { baseLanguage, language } from '../i18n';

import styles from './Title.module.css'

export type TitleArt = {
  avif: string;
  webp: string;
  width: number;
  height: number;
  /** Lettering that needs no translation, such as the app's name. */
  anyLanguage?: boolean;
};

/**
 * A screen's poster title. Most lettering is artwork drawn in English, so other
 * languages get the translated text instead; either way the heading's
 * accessible name is the translated text.
 */
export function Title(props: { text: string; art?: TitleArt }) {
  const art = () => (props.art?.anyLanguage || baseLanguage(language()) === 'en' ? props.art : undefined);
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
