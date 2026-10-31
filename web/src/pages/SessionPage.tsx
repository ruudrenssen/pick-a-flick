import { useParams } from '@solidjs/router';
import { createSignal, Match, Switch } from 'solid-js';
import { ErrorScreen } from '../components/ErrorScreen';
import { JoinSession } from '../components/JoinSession';
import { Session } from '../components/Session';
import { t } from '../i18n';
import { forgetToken, getToken, saveToken } from '../session/tokens';

/** /:code: the join form for newcomers, the Session itself for Members. */
export function SessionPage() {
  const params = useParams<{ code: string }>();
  const code = () => params.code.toUpperCase();
  const [token, setToken] = createSignal(getToken(code()));
  const [unauthorized, setUnauthorized] = createSignal(false);

  const onUnauthorized = () => {
    forgetToken(code());
    setToken(null);
    setUnauthorized(true);
  };

  return (
    <Switch>
      <Match when={unauthorized()}>
        <ErrorScreen kind="e401" title={t('unauthorized.title')} intro={t('unauthorized.intro')} />
      </Match>
      <Match when={!token()}>
        <JoinSession
          code={code()}
          onJoined={(newToken) => {
            saveToken(code(), newToken);
            setToken(newToken);
          }}
        />
      </Match>
      <Match when={token()}>
        {(memberToken) => <Session code={code()} token={memberToken()} onUnauthorized={onUnauthorized} />}
      </Match>
    </Switch>
  );
}
