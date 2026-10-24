import { createSignal } from 'solid-js';
import { t } from '../i18n';
import styles from './JoinForm.module.css'

/** The 4-letter code entry used to join a session. Owns its own input state
 *  and reports the trimmed, upper-cased code via `onJoin`. */
export function JoinForm(props: {
    onJoin: (code: string) => void;
}) {
    const [code, setCode] = createSignal('');

    return (
        <form
            class={styles['join-form']}
            onSubmit={(e) => {
                e.preventDefault();
                props.onJoin(code().toUpperCase());
            }}
        >
            <label class={styles['join-form-label-container']}>
                <span class={styles['join-form-label']}>{t('home.join.code')}</span>
                <input
                    class={styles['join-form-input']}
                    value={code()}
                    onInput={(e) => setCode(e.currentTarget.value.trim())}
                    required
                    pattern="[A-Za-z]{4}"
                    maxLength={4}
                    size="4"
                    autocapitalize="characters"
                    autocomplete="off"
                    placeholder='____'
                />
            </label>{' '}
            <button type="submit" tabIndex={0}>{t('home.join.submit')}</button>
        </form>
    );
}