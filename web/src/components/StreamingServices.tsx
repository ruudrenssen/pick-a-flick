import { For, Show } from 'solid-js';
import type { Movie } from '../api/client';
import { t } from '../i18n';
import styles from './StreamingServices.module.css';

/** The Session's streaming services the movie is on, as logos, or names where TMDB has no logo. */
export function StreamingServices(props: { services: Movie['services'] }) {
    return (
        <Show when={props.services.length > 0}>
            <section class={styles['services']}>
                <h3>{t('match.title')} {t('match.watchOn')}</h3>
                <ul>
                    <For each={props.services}>
                        {(service) => (
                            <li>
                                <Show when={service.logoUrl} fallback={service.name}>
                                    {(url) => <img src={url()} alt={service.name} title={service.name} width="48" height="48" />}
                                </Show>
                            </li>
                        )}
                    </For>
                </ul>
            </section>
        </Show>
    );
}
