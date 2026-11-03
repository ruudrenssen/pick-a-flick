import { Show, type Accessor } from 'solid-js';
import type { Closest } from '../api/client';
import { TITLES } from '../assets/titles';
import { t } from '../i18n';
import { Title } from './Title';
import { MovieCard } from './MovieCard';
import styles from './Exhausted.module.css'

/** The pool ran out: the Host can load more movies, and the closest call is offered. */
export function Exhausted(props: {
    isHost: Accessor<boolean>;
    canLoadMore: Accessor<boolean>;
    busy: Accessor<boolean>;
    closest: Accessor<Closest | undefined>;
    onLoadMore: () => void;
    onClosest: () => void;
}) {
    return (
        <div class={styles['exhausted-wrapper']}>
            <Show when={props.closest()}>
                {(c) => (
                    <section>
                        <h2>{t('closest.title')}</h2>
                        <Show when={c().movie} fallback={<p>{t('closest.none')}</p>}>
                            {(movie) => (
                                <>
                                    <p>{t('closest.approvals', { approvals: c().approvals, members: c().members })}</p>
                                    <MovieCard movie={movie()} />
                                </>
                            )}
                        </Show>
                    </section>
                )}
            </Show>
            <Title text={t('exhausted.title')} art={TITLES.nomatch} />
            <p>{t('exhausted.intro')}</p>
            <Show
                when={props.isHost()}
                fallback={<Show when={props.canLoadMore()}><p>{t('exhausted.waitingForHost')}</p></Show>}
            >
                <Show when={props.canLoadMore()} fallback={<p>{t('exhausted.noMore')}</p>}>
                    <button type="button" class="primary" disabled={props.busy()} onClick={props.onLoadMore}>
                        {t('exhausted.loadMore')}
                    </button>
                </Show>
            </Show>{' '}
            <button type="button" disabled={props.busy()} onClick={props.onClosest}>
                {t('exhausted.closest')}
            </button>
        </div>
    );
}