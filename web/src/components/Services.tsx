import type { Provider } from '../api/client';
import { type Accessor, For, Show } from 'solid-js';
import { t } from '../i18n';
import styles from './Services.module.css'

interface Props {
    services: Accessor<Provider[] | undefined>;
    providers: Accessor<number[]>;
    onToggle: (id: number, on: boolean) => void;
}

/** The streaming-service picker for a region, with its loading and empty states. */
export function Services({ services, providers, onToggle }: Props) {
    return (
        <fieldset class={styles["services"]}>
            <legend>{t('create.services')}</legend>
            <Show when={services()?.length} fallback={<p>{t('create.services.empty')}</p>}>
                <div class={styles['overflow']}>
                    <div class={styles['row']}>
                        <For each={services()}>
                            {(service) => (
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={providers().includes(service.id)}
                                        onChange={(e) => onToggle(service.id, e.currentTarget.checked)}
                                        tabIndex={0}
                                    />
                                    <Show when={service.logoUrl}>
                                        {(url) => <img src={url()} alt={service.name} />}
                                    </Show>
                                    <span>{service.name}</span>
                                </label>
                            )}
                        </For>                    </div>
                </div>
            </Show>
        </fieldset>
    );
}