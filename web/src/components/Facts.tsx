import { For } from 'solid-js';
import type { Movie } from '../api/client';
import { language, t, type MessageKey } from '../i18n';
import styles from './Facts.module.css';

/** `code` named in the user's language, or the code itself when the browser can't name it. */
function displayName(type: 'region' | 'language', code: string, locale: string): string {
    try {
        return new Intl.DisplayNames([locale], { type, fallback: 'code' }).of(code) ?? code;
    } catch {
        return code;
    }
}

/** Genre, country of origin and original language, as labelled lines like the crew. */
export function Facts(props: { movie: Movie }) {
    const facts = (): Array<[MessageKey, string[]]> => [
        ['movie.genre', props.movie.genres],
        ['movie.country', props.movie.originCountries.map((code) => displayName('region', code, language()))],
        [
            'movie.language',
            props.movie.originalLanguage ? [displayName('language', props.movie.originalLanguage, language())] : [],
        ],
    ];

    return (
        <dl class={styles['facts']}>
            <For each={facts().filter(([, values]) => values.length > 0)}>
                {([label, values]) => (
                    <div>
                        <dt>{t(label)}</dt>
                        <dd>{values.join(', ')}</dd>
                    </div>
                )}
            </For>
        </dl>
    );
}
