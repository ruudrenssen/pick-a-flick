import { For } from 'solid-js';
import type { Movie } from '../api/client';
import { language } from '../i18n';
import styles from './Facts.module.css';

/** `code` named in the user's language, or the code itself when the browser can't name it. */
function displayName(type: 'region' | 'language', code: string, locale: string): string {
    try {
        return new Intl.DisplayNames([locale], { type, fallback: 'code' }).of(code) ?? code;
    } catch {
        return code;
    }
}

/** Release year, country of origin, original language and age certification, as values without labels. */
export function Facts(props: { movie: Movie }) {
    const facts = (): string[][] => [
        // TMDB dates are YYYY-MM-DD, so the year is the first four characters.
        props.movie.releaseDate ? [props.movie.releaseDate.slice(0, 4)] : [],
        props.movie.originCountries.map((code) => displayName('region', code, language())),
        props.movie.originalLanguage ? [displayName('language', props.movie.originalLanguage, language())] : [],
        props.movie.certification ? [props.movie.certification] : [],
    ];

    return (
        <ul class={styles['facts']}>
            <For each={facts().filter((values) => values.length > 0)}>{(values) => <li>{values.join(', ')}</li>}</For>
        </ul>
    );
}
