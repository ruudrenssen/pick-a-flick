import type { Movie } from '../api/client';
import { t } from '../i18n';
import { MovieCard } from './MovieCard';

/** The Match: the movie everyone approved. */
export function Matched(props: { match: Movie }) {
    return (
        <>
            <h1>{t('match.title')}</h1>
            <p>{t('match.intro')}</p>
            <MovieCard movie={props.match} poster={false} />
        </>
    );
}