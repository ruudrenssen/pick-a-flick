import { For } from 'solid-js';
import type { Member, SessionView } from '../api/client';
import { t } from '../i18n';

import styles from "./MemberList.module.css"

/** A Member's nickname with its (host) / (you) markers. */
export function MemberList(props: {
    members: () => Member[];
    you: () => Pick<SessionView['you'], 'id'>;
}) {
    return (
        <section>
            <h2 class="sr-only">{t('session.members')}</h2>
            <ul class={styles['members']}>
                <For each={props.members()}>
                    {(m) => (
                        <li classList={{
                            [styles['active']]: m.id === props.you().id,
                            [styles['host']]: m.isHost
                        }}>
                            {m.nickname}
                        </li>
                    )}
                </For>
            </ul>
        </section>
    );
}