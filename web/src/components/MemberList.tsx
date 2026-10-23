import { For } from 'solid-js';
import type { Member, SessionView } from '../api/client';
import { t } from '../i18n';

/** A Member's nickname with its (host) / (you) markers. */
export function MemberList(props: {
    members: () => Member[];
    you: () => Pick<SessionView['you'], 'id'>;
}) {
    return (
        <section>
            <h2>{t('session.members')}</h2>
            <ul>
                <For each={props.members()}>
                    {(m) => (
                        <li>
                            {m.nickname} {m.isHost ? t('session.host') : ''} {m.id === props.you().id ? t('session.you') : ''}
                        </li>
                    )}
                </For>
            </ul>
        </section>
    );
}