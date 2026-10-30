import type { Movie } from '../api/client';
import { t } from '../i18n';
import { MovieCard } from './MovieCard';
import styles from './Matched.module.css'

/** The Match: the movie everyone approved, and where to stream it. */
export function Matched(props: { match: Movie }) {
    return (
        <>
            <h1 class={styles['tagline']}>{t('match.title')}</h1>
            <MovieCard movie={props.match} poster={false} services />
        </>
    );
}