import { Show, type Accessor } from 'solid-js';
import { t } from '../i18n';

/** The lobby: share the invite, or start voting when this Member is the Host. */
export function Lobby(props: {
    isHost: Accessor<boolean>;
    busy: Accessor<boolean>;
    copied: Accessor<boolean>;
    onShare: () => void;
    onStart: () => void;
}) {
    return (
        <>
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