import { Show, type Accessor } from 'solid-js';
import type { Movie, Turn } from '../api/client';
import { t } from '../i18n';
import { MovieCard } from './MovieCard';

/** The current movie to vote on, or the waiting message when none is offered. */
export function Voting(props: {
    turn: Accessor<Turn | undefined>;
    moviesLeft: () => number;
    busy: Accessor<boolean>;
    onVote: (movieId: number, choice: 'approve' | 'decline') => void;
}) {
    const movie = (): Movie | null => props.turn()?.movie ?? null;
    return (
        <>
            <p>{t('vote.moviesLeft', { count: props.moviesLeft() })}</p>
            <Show when={movie()} fallback={<p role="status">{t('vote.waiting')}</p>}>
                {(movie) => (
                    <>
                        <MovieCard movie={movie()} poster={false} />
                        <p>
                            <button type="button" disabled={props.busy()} onClick={() => props.onVote(movie().id, 'decline')}>
                                {t('vote.decline')}
                            </button>{' '}
                            <button type="button" class="primary" disabled={props.busy()} onClick={() => props.onVote(movie().id, 'approve')}>
                                {t('vote.approve')}
                            </button>
                        </p>
                    </>
                )}
            </Show>
        </>
    );
}