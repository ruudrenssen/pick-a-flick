import { Show, type Accessor } from 'solid-js';
import { t } from '../i18n';
import { Member, SessionView } from '../api/client';
import { MemberList } from './MemberList';
import { Title } from './Title';
import { TITLES } from '../assets/titles';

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

            <div>
                <span>{t('session.code')}</span>
                <span>{props.code}</span>
            </div>

            <p>
                <button type="button" onClick={props.onShare}>
                    {t('session.share')}
                </button>{' '}
                <Show when={props.copied()}>
                    <span role="status">{t('session.copied')}</span>
                </Show>
            </p>
            <Show when={props.isHost()} fallback={<p>{t('lobby.waitingForHost')}</p>}>
                <button type="button" class="primary" disabled={props.busy()} onClick={props.onStart}>
                    {t('lobby.start')}
                </button>
            </Show>
        </>
    );
}