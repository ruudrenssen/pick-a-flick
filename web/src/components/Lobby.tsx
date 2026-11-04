import { Show, type Accessor } from 'solid-js';
import { t } from '../i18n';
import { Member, SessionView } from '../api/client';
import { MemberList } from './MemberList';
import { SessionCode } from './SessionCode';
import { Title } from './Title';
import { TITLES } from '../assets/titles';
import styles from './Lobby.module.css'

/** The lobby: share the invite, or start voting when this Member is the Host. */
export function Lobby(props: {
    code: string
    isHost: Accessor<boolean>;
    members: () => Member[];
    you: () => Pick<SessionView['you'], 'id'>;
    busy: Accessor<boolean>;
    copied: Accessor<boolean>;
    /** The invite link to copy by hand, when the browser can't share or copy it. */
    manualLink: Accessor<string | undefined>;
    onShare: () => void;
    onStart: () => void;
}) {
    return (
        <>
            <div>
                <MemberList members={() => props.members()} you={() => props.you()} />
                <Title text={t('join.title')} art={TITLES.join} />
            </div>


            <SessionCode code={props.code}>
                <p>
                    <button class={styles['share-btn']} type="button" onClick={props.onShare}>
                        {t('session.share')}
                    </button>{' '}
                    <Show when={props.copied()}>
                        <span role="status">{t('session.copied')}</span>
                    </Show>
                </p>
                <Show when={props.manualLink()}>
                    {(link) => (
                        <input
                            class={styles['manual-link']}
                            type="text"
                            readOnly
                            value={link()}
                            aria-label={t('session.share')}
                            onFocus={(e) => e.currentTarget.select()}
                            ref={(el) => queueMicrotask(() => el.focus())}
                        />
                    )}
                </Show>
            </SessionCode>



            <Show when={props.isHost()} fallback={<p class={styles['waiting-text']}>{t('lobby.waitingForHost')}</p>}>
                <button type="button" class="primary" disabled={props.busy()} onClick={props.onStart}>
                    {t('lobby.start')}
                </button>
            </Show>
        </>
    );
}