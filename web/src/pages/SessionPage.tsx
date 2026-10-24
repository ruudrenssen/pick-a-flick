import { A, useNavigate, useParams } from '@solidjs/router';
import { createEffect, createResource, createSignal, For, Match, on, onCleanup, Show, Switch, type JSX } from 'solid-js';
import {
  api,
  ApiError,
  API_EVENTS_URL,
  setMemberToken,
  unwrap,
  type Closest,
  type SessionView,
  type Turn,
} from '../api/client';
import { ErrorMessage } from '../components/ErrorMessage';
import { MovieCard } from '../components/MovieCard';
import { Title } from '../components/Title';
import { TITLES } from '../assets/titles';
import { language, t } from '../i18n';
import { logoColours } from '../logoColours';
import { forgetToken, getToken, saveToken } from '../session/tokens';
import { useTheme, type Theme } from '../theme';

const SESSION_EVENTS = [
  'member_joined',
  'member_left',
  'host_changed',
  'session_started',
  'pool_changed',
  'movies_loaded',
  'exhausted',
  'match',
];

const THEMES: Record<SessionView['status'], Theme> = {
  lobby: 'join',
  voting: 'vote',
  matched: 'vote',
  exhausted: 'nomatch',
};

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
        <Unauthorized />
      </Match>
      <Match when={!token()}>
        <JoinForm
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

function Unauthorized() {
  useTheme(() => 'e401');
  return (
    <main>
      <Title text={t('unauthorized.title')} art={TITLES.e401} />
      <p>{t('unauthorized.intro')}</p>
      <A href="/" class="primary">{t('common.backHome')}</A>
    </main>
  );
}

function JoinForm(props: { code: string; onJoined: (token: string) => void }) {
  const [nickname, setNickname] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();
  useTheme(() => 'join');

  const errorText = () => {
    const err = error();
    if (err instanceof ApiError && err.status === 404) return t('join.notFound', { code: props.code });
    if (err instanceof ApiError && err.status === 409 && /started/i.test(err.message)) return t('join.started');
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
          body: { nickname: nickname().trim(), language: language() },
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
      <p>{t('session.code', { code: props.code })}</p>
      <form onSubmit={submit}>
        <label>
          {t('join.nickname')}{' '}
          <input value={nickname()} onInput={(e) => setNickname(e.currentTarget.value)} required maxLength={24} />
        </label>{' '}
        <button type="submit" disabled={busy()}>
          {busy() ? t('common.loading') : t('join.submit')}
        </button>
      </form>
      <Show when={error()}>
        {(err) => (
          <Show when={errorText()} fallback={<ErrorMessage error={err()} />}>
            {(text) => <p role="alert">{text()}</p>}
          </Show>
        )}
      </Show>
      <A href="/">{t('common.backHome')}</A>
    </main>
  );
}

function Session(props: { code: string; token: string; onUnauthorized: () => void }) {
  const navigate = useNavigate();
  const [session, setSession] = createSignal<SessionView>();
  const [turn, setTurn] = createSignal<Turn>();
  const [closest, setClosest] = createSignal<Closest>();
  const [error, setError] = createSignal<unknown>();
  const [busy, setBusy] = createSignal(false);
  const [copied, setCopied] = createSignal(false);
  const path = { params: { path: { code: props.code } } };
  useTheme(() => THEMES[session()?.status ?? 'lobby']);

  setMemberToken(props.token);
  onCleanup(() => setMemberToken(null));

  /** Runs an API call, sending a lost token back to the join flow and showing other errors. */
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      setError(undefined);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) props.onUnauthorized();
      else setError(err);
    } finally {
      setBusy(false);
    }
  }

  const refresh = () =>
    run(async () => {
      const latest = await unwrap(api.GET('/sessions/{code}', path));
      setSession(latest);
      if (latest.status === 'voting') setTurn(await unwrap(api.GET('/sessions/{code}/current', path)));
    });

  void refresh();

  // Every Session event can change what this Member sees, so any event means "refresh".
  const events = new EventSource(`${API_EVENTS_URL(props.code)}?token=${encodeURIComponent(props.token)}`);
  for (const type of SESSION_EVENTS) events.addEventListener(type, () => void refresh());
  onCleanup(() => events.close());

  // A new language changes this Member's movie texts, so the API needs to know.
  createEffect(
    on(language, (lang) =>
      run(async () => {
        await unwrap(api.PATCH('/sessions/{code}/members/me', { ...path, body: { language: lang } }));
        await refresh();
      }),
    { defer: true }),
  );

  // On Vote and Match the movie's TMDB poster is the screen's artwork and its
  // logo sets the colours, on top of the vote theme's defaults.
  const shown = () => {
    const s = session();
    return s?.status === 'voting' ? turn()?.movie : s?.status === 'matched' ? s.match : null;
  };
  const [colours] = createResource(() => shown()?.logoUrl, logoColours);
  const screenStyle = () => {
    const style: JSX.CSSProperties = {};
    const movie = shown();
    if (movie?.posterUrl) style['--art'] = `url("${movie.posterUrl}")`;
    const c = movie?.logoUrl ? colours.latest : null;
    if (c) Object.assign(style, { '--accent': c.accent, '--ink-label': c.inkLabel, '--ink': c.ink });
    return style;
  };

  const isHost = () => session()?.you.isHost ?? false;
  const inviteUrl = () => `${location.origin}/${props.code}`;

  async function share() {
    const url = inviteUrl();
    if (navigator.share) {
      await navigator.share({ title: document.title, text: t('session.shareText', { url }), url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    }
  }

  const vote = (movieId: number, choice: 'approve' | 'decline') =>
    run(async () => {
      setTurn(
        await unwrap(api.POST('/sessions/{code}/votes', { ...path, body: { movieId, vote: choice } })),
      );
      setSession(await unwrap(api.GET('/sessions/{code}', path)));
    });

  let leaveDialog: HTMLDialogElement | undefined;
  const leave = () =>
    run(async () => {
      await unwrap(api.DELETE('/sessions/{code}/members/me', path));
      forgetToken(props.code);
      navigate('/');
    });

  return (
    <main style={screenStyle()}>
      <Show when={error()}>{(err) => <ErrorMessage error={err()} onRetry={refresh} />}</Show>

      <Show when={session()} fallback={<p>{t('common.loading')}</p>}>
        {(s) => (
          <>
            <p>{t('session.code', { code: s().code })}</p>

            <Switch>
              <Match when={s().status === 'lobby'}>
                <p>
                  <button type="button" onClick={share}>
                    {t('session.share')}
                  </button>{' '}
                  <Show when={copied()}>
                    <span role="status">{t('session.copied')}</span>
                  </Show>
                </p>
                <Show when={isHost()} fallback={<p>{t('lobby.waitingForHost')}</p>}>
                  <button type="button" class="primary" disabled={busy()} onClick={() => run(async () => {
                    setSession(await unwrap(api.POST('/sessions/{code}/start', path)));
                    setTurn(await unwrap(api.GET('/sessions/{code}/current', path)));
                  })}>
                    {t('lobby.start')}
                  </button>
                </Show>
              </Match>

              <Match when={s().status === 'voting'}>
                <p>{t('vote.moviesLeft', { count: s().moviesLeft })}</p>
                <Show when={turn()?.movie} fallback={<p role="status">{t('vote.waiting')}</p>}>
                  {(movie) => (
                    <>
                      <MovieCard movie={movie()} poster={false} />
                      <p>
                        <button type="button" disabled={busy()} onClick={() => vote(movie().id, 'decline')}>
                          {t('vote.decline')}
                        </button>{' '}
                        <button type="button" class="primary" disabled={busy()} onClick={() => vote(movie().id, 'approve')}>
                          {t('vote.approve')}
                        </button>
                      </p>
                    </>
                  )}
                </Show>
              </Match>

              <Match when={s().status === 'matched' && s().match}>
                {(match) => (
                  <>
                    <h1>{t('match.title')}</h1>
                    <p>{t('match.intro')}</p>
                    <MovieCard movie={match()} poster={false} />
                  </>
                )}
              </Match>

              <Match when={s().status === 'exhausted'}>
                <Title text={t('exhausted.title')} art={TITLES.nomatch} />
                <p>{t('exhausted.intro')}</p>
                <Show
                  when={isHost()}
                  fallback={<Show when={s().canLoadMore}><p>{t('exhausted.waitingForHost')}</p></Show>}
                >
                  <Show when={s().canLoadMore} fallback={<p>{t('exhausted.noMore')}</p>}>
                    <button type="button" class="primary" disabled={busy()} onClick={() => run(async () => {
                      await unwrap(api.POST('/sessions/{code}/load-more', path));
                      setClosest(undefined);
                      await refresh();
                    })}>
                      {t('exhausted.loadMore')}
                    </button>
                  </Show>
                </Show>{' '}
                <button type="button" disabled={busy()} onClick={() => run(async () => {
                  setClosest(await unwrap(api.GET('/sessions/{code}/closest', path)));
                })}>
                  {t('exhausted.closest')}
                </button>
                <Show when={closest()}>
                  {(c) => (
                    <section>
                      <h2>{t('closest.title')}</h2>
                      <Show when={c().movie} fallback={<p>{t('closest.none')}</p>}>
                        {(movie) => (
                          <>
                            <p>{t('closest.approvals', { approvals: c().approvals, members: c().members })}</p>
                            <MovieCard movie={movie()} />
                          </>
                        )}
                      </Show>
                    </section>
                  )}
                </Show>
              </Match>
            </Switch>

            <section>
              <h2>{t('session.members')}</h2>
              <ul>
                <For each={s().members}>
                  {(m) => (
                    <li>
                      {m.nickname} {m.isHost ? t('session.host') : ''} {m.id === s().you.id ? t('session.you') : ''}
                    </li>
                  )}
                </For>
              </ul>
            </section>

            <Show when={s().status !== 'matched'}>
              <button type="button" aria-haspopup="dialog" disabled={busy()} onClick={() => leaveDialog?.showModal()}>
                {t('session.leave')}
              </button>
              <dialog ref={leaveDialog} aria-labelledby="leave-title">
                <h2 id="leave-title">{t('leave.title')}</h2>
                <p>{t(s().status === 'lobby' ? 'leave.intro' : 'leave.introLocked')}</p>
                <p>
                  <button type="button" autofocus onClick={() => leaveDialog?.close()}>
                    {t('leave.stay')}
                  </button>
                  <button type="button" class="primary" disabled={busy()} onClick={() => {
                    leaveDialog?.close();
                    void leave();
                  }}>
                    {t('leave.confirm')}
                  </button>
                </p>
              </dialog>
            </Show>
          </>
        )}
      </Show>
    </main>
  );
}
