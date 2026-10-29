import { A, useNavigate, useParams } from '@solidjs/router';
import { createEffect, createMemo, createResource, createSignal, For, Match, on, onCleanup, Show, Switch, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  api,
  ApiError,
  API_EVENTS_URL,
  readableLogoUrl,
  setMemberToken,
  unwrap,
  type Closest,
  type SessionView,
  type Turn,
} from '../api/client';
import { Exhausted } from '../components/Exhausted';
import { Lobby } from '../components/Lobby';
import { Matched } from '../components/Matched';
import { Voting } from '../components/Voting';
import { Title } from '../components/Title';
import { TITLES } from '../assets/titles';
import { language, t } from '../i18n';
import { logoColours } from '../logoColours';
import { forgetToken, getToken, saveToken } from '../session/tokens';
import { useTheme, type Theme } from '../theme';
import { ErrorMessage } from '../components/ErrorMessage';
import { Facts } from '../components/Facts';
import { headerSlot } from '../headerSlot';
import styles from './SessionPage.module.css'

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
      <p>{t('join.code', { code: props.code })}</p>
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
  const [colours] = createResource(
    () => shown()?.logoUrl,
    (url) => logoColours(readableLogoUrl(url)),
  );
  // The poster fades in once it and the logo the title shows have loaded, so
  // neither pops in halfway. Keyed by URL, so a refreshed session that shows
  // the same movie doesn't start over.
  const artKey = createMemo(() => {
    const movie = shown();
    return movie?.posterUrl ? JSON.stringify([movie.posterUrl, movie.logoUrl]) : null;
  });
  const [loadedArt, setLoadedArt] = createSignal<string>();
  createEffect(on(artKey, (key) => {
    if (!key) return;
    const [poster, logo] = JSON.parse(key) as [string, string | null];
    Promise.all([preload(poster), logo && preload(readableLogoUrl(logo), true)]).then(() => setLoadedArt(key));
  }));
  const posterState = () => (artKey() ? (loadedArt() === artKey() ? 'ready' : 'loading') : undefined);

  const screenStyle = () => {
    const style: JSX.CSSProperties = {};
    const movie = shown();
    if (movie?.posterUrl) style['--art'] = `url("${movie.posterUrl}")`;
    const c = movie?.logoUrl ? colours.latest : null;
    if (c) Object.assign(style, {'--screen': c.shade, '--accent': c.accent, '--ink-label': c.inkLabel, '--ink': c.ink });
    return style;
  };

  const isHost = () => session()?.you.isHost ?? false;
  const inviteUrl = () => `${location.origin}/${props.code}`;

  async function share() {
    const url = inviteUrl();
    if (navigator.share) {
      await navigator.share({ title: document.title, text: t('session.shareText', { url }), url }).catch(() => { });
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
    <main style={screenStyle()} class={styles['wrapper']} data-poster={posterState()}>
      <Show when={error()}>{(err) => <ErrorMessage error={err()} onRetry={refresh} />}</Show>

      <Show when={session()} fallback={<p>{t('common.loading')}</p>}>
        {(s) => (
          <>
            <Show when={s().status !== 'matched'}>
              {/* The first row of the screen: the facts while voting, empty otherwise. */}
              <div class={styles['session-facts']}>
                <Show when={s().status === 'voting' && turn()?.movie}>{(movie) => <Facts movie={movie()} />}</Show>
              </div>

              <Show when={headerSlot()}>
                {(slot) => (
                  <Portal mount={slot()}>
                    <button class={styles['session-leave']} type="button" aria-haspopup="dialog" disabled={busy()} onClick={() => leaveDialog?.showModal()}>
                      {t('session.leave')}
                    </button>

                    <dialog ref={leaveDialog} aria-labelledby="leave-title">
                      <h2 id="leave-title">{t('leave.title')}</h2>
                      <p>{t(s().status === 'lobby' ? 'leave.intro' : 'leave.introLocked')}</p>
                      <p class={styles['dialog-buttons']}>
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
                  </Portal>
                )}
              </Show>
            </Show>

            <Switch>
              <Match when={s().status === 'lobby'}>
                <Lobby
                  isHost={isHost}
                  busy={busy}
                  code={s().code}
                  members={() => s().members}
                  you={() => s().you}
                  copied={copied}
                  onShare={share}
                  onStart={() =>
                    run(async () => {
                      setSession(await unwrap(api.POST('/sessions/{code}/start', path)));
                      setTurn(await unwrap(api.GET('/sessions/{code}/current', path)));
                    })
                  }
                />
              </Match>

              <Match when={s().status === 'voting'}>
                <Voting
                  turn={turn}
                  moviesLeft={() => s().moviesLeft}
                  busy={busy}
                  onVote={vote}
                />
              </Match>

              <Match when={s().status === 'matched' && s().match}>
                <Matched match={s().match!} />
              </Match>

              <Match when={s().status === 'exhausted'}>
                <Exhausted
                  isHost={isHost}
                  canLoadMore={() => s().canLoadMore}
                  busy={busy}
                  closest={closest}
                  onLoadMore={() =>
                    run(async () => {
                      await unwrap(api.POST('/sessions/{code}/load-more', path));
                      setClosest(undefined);
                      await refresh();
                    })
                  }
                  onClosest={() =>
                    run(async () => {
                      setClosest(await unwrap(api.GET('/sessions/{code}/closest', path)));
                    })
                  }
                />
              </Match>
            </Switch>

          </>
        )}
      </Show>
    </main>
  );
}

/** Resolves once the image has loaded or failed. `cors` matches an <img crossorigin>, so both share one cached copy. */
function preload(src: string, cors = false): Promise<void> {
  return new Promise((done) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = img.onerror = () => done();
    img.src = src;
  });
}
