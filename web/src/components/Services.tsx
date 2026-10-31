import type { Provider } from '../api/client';
import { createSignal, createMemo, type Accessor, For, Show } from 'solid-js';
import { t } from '../i18n';
import styles from './Services.module.css'

interface Props {
    services: Accessor<Provider[] | undefined>;
    providers: Accessor<number[]>;
    onToggle: (id: number, on: boolean) => void;
}

/** How many services show before "show all" is offered. */
const COLLAPSED_COUNT = 12;

/** The streaming-service picker for a region, with its loading and empty states. */
export function Services(props: Props) {
    // Only the first few services show until "show all" is tapped.
    const [showAll, setShowAll] = createSignal(false);
    const hasMore = () => (props.services()?.length ?? 0) > COLLAPSED_COUNT;
    const visible = createMemo(() => {
        const all = props.services();
        if (!all) return [];
        return showAll() ? all : all.slice(0, COLLAPSED_COUNT);
    });

    return (
        <fieldset class={styles["services"]}>
            <legend>{t('create.services')}</legend>
            <Show when={props.services()?.length} fallback={<p>{t('create.services.empty')}</p>}>
                <div class={styles['overflow']}>
                    <div class={styles['row']}>
                        <For each={visible()}>
                            {(service) => (
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={props.providers().includes(service.id)}
                                        onChange={(e) => props.onToggle(service.id, e.currentTarget.checked)}
                                        tabIndex={0}
                                    />
                                    <Show when={service.logoUrl}>
                                        {(url) => <img src={url()} alt={service.name} />}
                                    </Show>
                                    <span class={styles['label']}>{service.name}</span>
                                </label>
                            )}
                        </For>
                        <Show when={hasMore()}>
                            <button
                                type="button"
                                class={styles['toggle']}
                                onClick={() => setShowAll((on) => !on)}
                                tabIndex={0}
                            >
                                {showAll() ? t('create.services.showLess') : t('create.services.showAll')}
                            </button>
                        </Show>
                    </div>
                </div>
            </Show>
        </fieldset>
    );
}