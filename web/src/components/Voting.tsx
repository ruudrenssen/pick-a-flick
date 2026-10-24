import { Show, type Accessor } from 'solid-js';
import type { Movie, Turn } from '../api/client';
import { t } from '../i18n';
import { MovieCard } from './MovieCard';
import styles from './Voting.module.css'

/** The current movie to vote on, or the waiting message when none is offered. */
export function Voting(props: {
    turn: Accessor<Turn | undefined>;
    moviesLeft: () => number;
    busy: Accessor<boolean>;
    onVote: (movieId: number, choice: 'approve' | 'decline') => void;
}) {
    const movie = (): Movie | null => props.turn()?.movie ?? null;
    const progress = () => (250 - props.moviesLeft()) / 250 * 100;

    return (
        <>
            <div class={styles['progress']} style={{
                width: `${progress()}%`
            }}>
                <div class={styles['progress-bar']}></div>
                <span class='sr-only'>{t('vote.moviesLeft', { count: props.moviesLeft() })}</span>
            </div>
            <Show when={movie()} fallback={<p role="status">{t('vote.waiting')}</p>}>
                {(movie) => (
                    <>
                        <MovieCard movie={movie()} poster={false} />
                        <div class={styles['vote-btns']}>
                            <button type="button" disabled={props.busy()} onClick={() => props.onVote(movie().id, 'decline')}>
                                {t('vote.decline')}
                            </button>{' '}
                            <button type="button" class="primary" disabled={props.busy()} onClick={() => props.onVote(movie().id, 'approve')}>
                                {t('vote.approve')}
                            </button>
                        </div>
                    </>
                )}
            </Show>
        </>
    );
}
