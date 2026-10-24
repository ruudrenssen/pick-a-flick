import { For, Show } from 'solid-js';
import type { Movie } from '../api/client';
import { t, type MessageKey } from '../i18n';
import styles from './Credits.module.css';

/** Director, Writer and Music, then the top billed cast as a row to swipe through. */
export function Credits(props: { credits: Movie['credits'] }) {
    const crew = (): Array<[MessageKey, string[]]> => [
        ['credits.director', props.credits.directors],
        ['credits.writer', props.credits.writers],
        ['credits.music', props.credits.music],
    ];

    return (
        <>
            <dl class={styles['crew']}>
                <For each={crew().filter(([, names]) => names.length > 0)}>
                    {([label, names]) => (
                        <div>
                            <dt>{t(label)}</dt>
                            <dd>{names.join(', ')}</dd>
                        </div>
                    )}
                </For>
            </dl>
            <Show when={props.credits.cast.length > 0}>
                <section class={styles['cast']}>
                    <h3>{t('credits.cast')}</h3>
                    <ul>
                        <For each={props.credits.cast}>
                            {(actor) => (
                                <li>
                                    <Show when={actor.profileUrl} fallback={<span class={styles['portrait']} aria-hidden="true" />}>
                                        {(url) => <img class={styles['portrait']} src={url()} alt="" loading="lazy" width="185" height="278" />}
                                    </Show>
                                    <span class={styles['name']}>{actor.name}</span>
                                    <Show when={actor.character}>
                                        <span class={styles['character']}>{actor.character}</span>
                                    </Show>
                                </li>
                            )}
                        </For>
                    </ul>
                </section>
            </Show>
        </>
    );
}
