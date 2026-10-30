import { For, Show } from 'solid-js';
import type { Member, SessionView } from '../api/client';
import { t } from '../i18n';

import styles from "./MemberList.module.css"

const MAX_VISIBLE = 5;
// "and 1 more" would take the same room as naming that member, so only collapse 2 or more.
const MIN_HIDDEN = 2;

/** A Member's nickname with its (host) / (you) markers; with 7 or more, the first 5 and a count of the rest. */
export function MemberList(props: {
    members: () => Member[];
    you: () => Pick<SessionView['you'], 'id'>;
}) {
    const hiddenCount = () => {
        const hidden = props.members().length - MAX_VISIBLE;
        return hidden >= MIN_HIDDEN ? hidden : 0;
    };
    const visible = () => (hiddenCount() > 0 ? props.members().slice(0, MAX_VISIBLE) : props.members());

    return (
        <section>
            <h2 class="sr-only">{t('session.members')}</h2>
            <ul class={styles['members']}>
                <For each={visible()}>
                    {(m) => (
                        <li classList={{
                            [styles['active']]: m.id === props.you().id,
                            [styles['host']]: m.isHost
                        }}>
                            {m.nickname}
                        </li>
                    )}
                </For>
                <Show when={hiddenCount() > 0}>
                    <li>{t('session.moreMembers', { count: hiddenCount() })}</li>
                </Show>
            </ul>
        </section>
    );
}