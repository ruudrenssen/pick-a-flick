import { Show } from 'solid-js';
import { language } from '../i18n';

export type TitleArt = { avif: string; webp: string; width: number; height: number };

/**
 * A screen's poster title. The lettering is artwork drawn in English, so other
 * languages get the translated text instead; either way the heading's
 * accessible name is the translated text.
 */
export function Title(props: { text: string; art?: TitleArt }) {
  const english = () => language().split('-')[0] === 'en';
  return (
    <h1>
      <Show when={english() && props.art} fallback={props.text}>
        {(art) => (
          <picture>
            <source type="image/avif" srcset={art().avif} />
            <img src={art().webp} alt={props.text} width={art().width} height={art().height} />
          </picture>
        )}
      </Show>
    </h1>
  );
}
