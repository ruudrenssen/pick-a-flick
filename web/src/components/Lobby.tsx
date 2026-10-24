import { Show, type Accessor } from 'solid-js';
import { t } from '../i18n';
import { Member, SessionView } from '../api/client';
import { MemberList } from './MemberList';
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
    onShare: () => void;
    onStart: () => void;
}) {
    return (
        <>
          <MemberList members={() => props.members()} you={() => props.you()} />

            <Title text={t('join.title')} art={TITLES.join} />

            <div class={styles['session-code']}>
                <div class={styles['code-wrapper']}>
                    <span class={styles['code-title']}>{t('session.code')}</span>
                    <span class={styles['code-display']}>{props.code}</span>
                </div>
                
                <p>
                    <button class={styles['share-btn']} type="button" onClick={props.onShare}>
                        {t('session.share')}
                    </button>{' '}
                    <Show when={props.copied()}>
                        <span role="status">{t('session.copied')}</span>
                    </Show>
                </p>
            </div>



            <Show when={props.isHost()} fallback={<p class={styles['waiting-text']}>{t('lobby.waitingForHost')}</p>}>
                <button type="button" class="primary" disabled={props.busy()} onClick={props.onStart}>
                    {t('lobby.start')}
                </button>
            </Show>
        </>
    );
}