import { A } from '@solidjs/router';
import { createSignal, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { api, ApiError, unwrap } from '../api/client';
import { TITLES } from '../assets/titles';
import { language, t } from '../i18n';
import { headerSlot } from '../headerSlot';
import { useTheme } from '../theme';
import { ErrorMessage } from './ErrorMessage';
import { Notice } from './Notice';
import { SessionCode } from './SessionCode';
import { excludedBody } from '../session/remembered';
import { Title } from './Title';

/** Joining a Session by its code: the newcomer picks a nickname. */
export function JoinSession(props: { code: string; onJoined: (token: string) => void }) {
  const [nickname, setNickname] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();
  useTheme(() => 'join');

  // A missing Session is an error; one that has already started is a warning.
  const known = () => {
    const err = error();
    if (err instanceof ApiError && err.status === 404) return { kind: 'error' as const, text: t('join.notFound', { code: props.code }) };
    if (err instanceof ApiError && err.status === 409 && /started/i.test(err.message)) return { kind: 'warning' as const, text: t('join.started') };
    return null;
  };

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const joined = await unwrap(
        api.POST('/sessions/{code}/members', {
          params: { path: { code: props.code } },
          body: { nickname: nickname().trim(), language: language(), ...excludedBody() },
        }),
      );
      props.onJoined(joined.token);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <main>
      <Title text={t('join.title')} art={TITLES.join} />
      <SessionCode code={props.code} />
      <form onSubmit={submit}>
        <label>
          {t('join.nickname')}{' '}
          <input value={nickname()} onInput={(e) => setNickname(e.currentTarget.value)} required maxLength={24} />
        </label>{' '}
        <button type="submit" disabled={busy()}>
          {busy() ? t('common.loading') : t('join.submit')}
        </button>
        <Show when={error()}>
          {(err) => (
            <Show when={known()} fallback={<ErrorMessage error={err()} />}>
              {(notice) => <Notice kind={notice().kind} role="alert">{notice().text}</Notice>}
            </Show>
          )}
        </Show>
      </form>
      <Show when={headerSlot()}>
        {(slot) => (
          <Portal mount={slot()}>
            <A href="/" class="header-action">{t('session.leave')}</A>
          </Portal>
        )}
      </Show>
    </main>
  );
}
