import { useNavigate } from '@solidjs/router';
import { createEffect, createMemo, createResource, createSignal, Match, on, onCleanup, Show, Switch, type JSX } from 'solid-js';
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
import { headerSlot } from '../headerSlot';
import { language, t } from '../i18n';
import { logoColours } from '../logoColours';
import { remember } from '../session/remembered';
import { forgetToken } from '../session/tokens';
import { useTheme, type Theme } from '../theme';
import { ErrorMessage } from './ErrorMessage';
import { Exhausted } from './Exhausted';
import { Facts } from './Facts';
import { Lobby } from './Lobby';
import { Matched } from './Matched';
import { Voting } from './Voting';
import styles from './Session.module.css';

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

/** A Member's view of the Session: it follows the event stream and shows the phase it is in. */
export function Session(props: { code: string; token: string; onUnauthorized: () => void }) {
  const navigate = useNavigate();
  const [session, setSession] = createSignal<SessionView>();
  const [turn, setTurn] = createSignal<Turn>();
  const [closest, setClosest] = createSignal<Closest>();
  const [error, setError] = createSignal<unknown>();
  const [busy, setBusy] = createSignal(false);
  const [copied, setCopied] = createSignal(false);
  // Shown when the browser can neither share nor copy (plain HTTP, or a refused clipboard).
  const [manualLink, setManualLink] = createSignal<string>();
  const path = { params: { path: { code: props.code } } };
  const fetchSession = () => unwrap(api.GET('/sessions/{code}', path));
  const fetchTurn = () => unwrap(api.GET('/sessions/{code}/current', path));
  useTheme(() => THEMES[session()?.status ?? 'lobby']);

  setMemberToken(props.token);
  onCleanup(() => setMemberToken(null));

  // Counts this Member's own actions and reloads. A reload only shows what it
  // fetched when nothing newer started meanwhile, so a slow reload can't bring
  // back a movie this Member has just voted on.
  let generation = 0;
  // A dropped reload may have carried news (a Match, someone leaving), so the
  // newest reload that was dropped runs again once no action is running.
  let latestRefresh = 0;
  let acting = 0;
  let reloadAfterAction = false;

  /** Sends a lost token back to the join flow and shows other errors. */
  function fail(err: unknown) {
    if (err instanceof ApiError && err.status === 401) props.onUnauthorized();
    else setError(err);
  }

  /** Runs one of this Member's own actions, with the buttons disabled meanwhile. */
  async function run(action: () => Promise<void>) {
    generation++;
    acting++;
    setBusy(true);
    try {
      await action();
      setError(undefined);
    } catch (err) {
      fail(err);
    } finally {
      // A reload that overlapped this action may have fetched from before it.
      generation++;
      acting--;
      setBusy(false);
      if (acting === 0 && reloadAfterAction) {
        reloadAfterAction = false;
        void refresh();
      }
    }
  }

  /**
   * Reloads the Session and the current movie in the background. It never
   * disables anything: every Member votes on their own movie, so another
   * Member's vote is no reason to wait.
   */
  async function refresh() {
    const id = ++latestRefresh;
    const mine = ++generation;
    const dropped = () => {
      if (id !== latestRefresh) return; // A newer reload is on its way.
      if (acting > 0) reloadAfterAction = true;
      else void refresh();
    };
    try {
      const latest = await fetchSession();
      const latestTurn = latest.status === 'voting' ? await fetchTurn() : undefined;
      if (mine !== generation) return dropped();
      setSession(latest);
      if (latestTurn) setTurn(latestTurn);
      setError(undefined);
    } catch (err) {
      if (mine === generation) fail(err);
      else dropped();
    }
  }

  void refresh();

  // The group has probably watched its match, so it stays out of later Sessions.
  createEffect(on(() => session()?.match?.id, (id) => id !== undefined && remember(id)));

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

  /** What leaving does to you and, when you are the Host, to the Session (see removeMember in the API). */
  const leaveText = () => {
    const view = session();
    if (!view) return '';
    const others = view.members.filter((m) => m.id !== view.you.id);
    const lobby = view.status === 'lobby';
    // Alone, leaving ends the Session for good.
    if (others.length === 0) return t('leave.introLast');
    // The Host role passes to the longest-present Member, who is first in join order.
    if (view.you.isHost) return t(lobby ? 'leave.introHost' : 'leave.introLockedHost', { name: others[0].nickname });
    return t(lobby ? 'leave.intro' : 'leave.introLocked');
  };
  const inviteUrl = () => `${location.origin}/${props.code}`;

  async function share() {
    const url = inviteUrl();
    if (navigator.share) {
      await navigator.share({ title: document.title, text: t('session.shareText', { url }), url }).catch(() => { });
    } else {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      } catch {
        setManualLink(url);
      }
    }
  }

  const vote = (movieId: number, choice: 'approve' | 'decline') =>
    run(async () => {
      const next = await unwrap(api.POST('/sessions/{code}/votes', { ...path, body: { movieId, vote: choice } }));
      // Declined movies stay out of this device's next Sessions too.
      if (choice === 'decline') remember(movieId);
      setTurn(next);
      setSession(await fetchSession());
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
            </Show>

            <Show when={headerSlot()}>
              {(slot) => (
                <Portal mount={slot()}>
                  <button class="header-action" type="button" aria-haspopup="dialog" disabled={busy()} onClick={() => leaveDialog?.showModal()}>
                    {t('session.leave')}
                  </button>

                  <dialog ref={leaveDialog} aria-labelledby="leave-title">
                    <h2 id="leave-title">{t('leave.title')}</h2>
                    <p>{leaveText()}</p>
                    <div class="dialog-buttons">
                      <button type="button" autofocus onClick={() => leaveDialog?.close()}>
                        {t('leave.stay')}
                      </button>
                      <button type="button" class="primary" disabled={busy()} onClick={() => {
                        leaveDialog?.close();
                        void leave();
                      }}>
                        {t('leave.confirm')}
                      </button>
                    </div>
                  </dialog>
                </Portal>
              )}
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
                  manualLink={manualLink}
                  onShare={share}
                  onStart={() =>
                    run(async () => {
                      setSession(await unwrap(api.POST('/sessions/{code}/start', path)));
                      setTurn(await fetchTurn());
                    })
                  }
                />
              </Match>

              <Match when={s().status === 'voting'}>
                <Voting
                  turn={turn}
                  moviesLeft={() => s().moviesLeft}
                  poolSize={() => s().poolSize}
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
