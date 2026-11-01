import type { JSX } from 'solid-js';
import { t } from '../i18n';
import styles from './SessionCode.module.css';

/** The Session's code, centred and large, as shown in the Lobby and on Join.
 *  Anything passed as children (the Lobby's invite link) sits below the code. */
export function SessionCode(props: { code: string; children?: JSX.Element }) {
    return (
        <div class={styles['session-code']}>
            <div class={styles['code-wrapper']}>
                <span class={styles['code-title']}>{t('session.code')}</span>
                <span class={styles['code-display']}>{props.code}</span>
            </div>
            {props.children}
        </div>
    );
}
