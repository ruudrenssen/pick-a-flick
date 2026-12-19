import { For } from 'solid-js';
import type { Movie } from '../api/client';
import { language } from '../i18n';
import styles from './Facts.module.css';

/** Language `code` named in the user's language, or the code itself when the browser can't name it. */
function languageName(code: string, locale: string): string {
    try {
        return new Intl.DisplayNames([locale], { type: 'language', fallback: 'code' }).of(code) ?? code;
    } catch {
        return code;
    }
}

/** Release year, countries of origin (as codes), original language and age certification, as values without labels. */
export function Facts(props: { movie: Movie }) {
    const facts = (): string[][] => [
        // TMDB dates are YYYY-MM-DD, so the year is the first four characters.
        props.movie.releaseDate ? [props.movie.releaseDate.slice(0, 4)] : [],
        props.movie.originCountries,
        props.movie.originalLanguage ? [languageName(props.movie.originalLanguage, language())] : [],
        props.movie.certification ? [props.movie.certification] : [],
    ];

    return (
        <ul class={styles['facts']}>
            <For each={facts().filter((values) => values.length > 0)}>{(values) => <li>{values.join(', ')}</li>}</For>
        </ul>
    );
}
