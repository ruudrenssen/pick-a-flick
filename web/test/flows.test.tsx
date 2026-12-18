import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { setLanguage } from '../src/i18n';
import { FakeEventSource, fakeApi, guest, languages, member, movie, sessionView } from './fakeApi';

// jsdom can't decode images, so the logo's colours are stubbed.
vi.mock('../src/logoColours', () => ({
  logoColours: async () => ({ accent: '#ff8800', inkLabel: '#ff8800', ink: '#ffc488' }),
}));

function open(path: string) {
  setLanguage('en-US');
  history.replaceState(null, '', path);
  return render(() => <App />);
}

describe('home', () => {
  it('links to creating a session and joins by code', async () => {
    fakeApi({ 'GET /catalog/languages': () => languages });
    open('/');
    expect(screen.getByRole('heading', { name: 'Pick a Flick' })).toBeTruthy();
    expect(document.body.dataset.theme).toBe('home');
    expect(screen.getByRole('link', { name: 'Create a session' }).getAttribute('href')).toBe('/create');

    await userEvent.type(screen.getByLabelText('Code'), 'abcd');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'POST /sessions/{code}/members': () => new Response('{}', { status: 404 }),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Join' }));
    await waitFor(() => expect(location.pathname).toBe('/ABCD'));
    expect(screen.getByRole('heading', { name: 'Join our session' })).toBeTruthy();
    expect(document.body.dataset.theme).toBe('join');
  });
});

describe('create', () => {
  it('creates a session with the chosen settings and opens it', async () => {
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /catalog/regions': () => [
        { code: 'NL', name: 'Netherlands', kidsMode: true },
        { code: 'US', name: 'United States', kidsMode: true },
      ],
      'GET /catalog/providers': () => [
        { id: 8, name: 'Netflix', logoUrl: null },
        { id: 337, name: 'Disney Plus', logoUrl: null },
      ],
      'POST /sessions': () => ({ token: 'tok', session: sessionView({ status: 'lobby' }) }),
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    open('/create');

    // The form shows once the regions and services have loaded.
    await userEvent.type(await screen.findByLabelText('Your name'), 'Rudy');
    await userEvent.click(screen.getByLabelText('Netflix'));
    expect((screen.getByLabelText('Children watching?') as HTMLInputElement).checked).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Create session' }));

    await waitFor(() => expect(location.pathname).toBe('/ABCD'));
    expect(calls.find((c) => c.route === 'POST /sessions')?.body).toEqual({
      nickname: 'Rudy',
      language: 'en-US',
      settings: { region: 'US', providers: [8], kidsMode: true, shuffle: false },
    });
    expect(localStorage.getItem('pick-a-flick:session:ABCD')).toBe('tok');
    expect(await screen.findByRole('button', { name: 'invite via shared link' })).toBeTruthy();
  });
});

describe('join', () => {
  it('explains that a started session cannot be joined', async () => {
    fakeApi({
      'GET /catalog/languages': () => languages,
      'POST /sessions/{code}/members': () =>
        Response.json({ error: 'conflict', message: 'This Session has already started' }, { status: 409 }),
    });
    open('/ABCD');
    await userEvent.type(screen.getByLabelText('Your name'), 'Sam');
    await userEvent.click(screen.getByRole('button', { name: 'Join session' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/already started/);
    expect(alert.dataset['kind']).toBe('warning');
  });

  it('offers Leave session in the header, which goes home', async () => {
    fakeApi({ 'GET /catalog/languages': () => languages });
    open('/ABCD');
    expect(screen.queryByRole('link', { name: 'Go to homepage' })).toBeNull();
    const leave = screen.getByRole('link', { name: 'Leave session' });
    expect(leave.closest('header')).toBeTruthy();
    await userEvent.click(leave);
    expect(location.pathname).toBe('/');
  });

  it('shows the title lettering drawn for the UI language', async () => {
    fakeApi({ 'GET /catalog/languages': () => languages });
    open('/ABCD');
    const heading = screen.getByRole('heading', { name: 'Join our session' });
    expect(heading.querySelector('img')?.getAttribute('src')).toMatch(/join\.webp/);

    setLanguage('nl-NL');
    const translated = await screen.findByRole('heading', { name: 'Doe mee met onze sessie' });
    expect(translated.querySelector('img')?.getAttribute('src')).toMatch(/join-nl\.webp/);
    expect(translated.querySelector('source')?.getAttribute('srcset')).toMatch(/join-nl\.avif/);
  });

  it("shows the app's logo in every language", async () => {
    fakeApi({ 'GET /catalog/languages': () => languages });
    open('/');
    setLanguage('nl-NL');
    await screen.findByText('Of start een sessie en nodig familie en vrienden uit!');
    expect(screen.getByRole('heading', { name: 'Pick a Flick' }).querySelector('img')).toBeTruthy();
  });
});

describe('voting', () => {
  it('shows the current movie, votes, and moves on to the next', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: { ...movie(1), posterUrl: 'https://image.tmdb.org/p1.jpg' } }),
      'POST /sessions/{code}/votes': () => ({ status: 'movie', movie: movie(2) }),
    });
    open('/ABCD');

    expect(await screen.findByRole('heading', { name: 'Movie 1' })).toBeTruthy();
    expect(screen.getByText('About movie 1')).toBeTruthy();
    expect(document.body.dataset.theme).toBe('vote');
    // The poster is the screen's artwork, not an image in the card.
    expect(document.querySelector('main')!.style.getPropertyValue('--art')).toBe('url("https://image.tmdb.org/p1.jpg")');
    expect(screen.queryByRole('img')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));

    expect(await screen.findByRole('heading', { name: 'Movie 2' })).toBeTruthy();
    const vote = calls.find((c) => c.route === 'POST /sessions/ABCD/votes')!;
    expect(vote.body).toEqual({ movieId: 1, vote: 'approve' });
    expect(vote.authorization).toBe('Bearer tok');
  });

  it('scrolls the screen and the card back to the start for the next movie', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
      'POST /sessions/{code}/votes': () => ({ status: 'movie', movie: movie(2) }),
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    // jsdom has no layout, so the scroll positions are set by hand.
    const screenEl = document.querySelector('main')!;
    const inner = document.createElement('div');
    screenEl.append(inner);
    screenEl.scrollTop = 600;
    inner.scrollLeft = 300;
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));

    await screen.findByRole('heading', { name: 'Movie 2' });
    expect(screenEl.scrollTop).toBe(0);
    expect(inner.scrollLeft).toBe(0);
  });

  it('refreshes on a live event and shows the match', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let matched = false;
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => (matched ? sessionView({ status: 'matched', match: { ...movie(7), services: [{ id: 8, name: 'Netflix', logoUrl: null }] } }) : sessionView()),
      'GET /sessions/{code}/current': () => ({ status: 'waiting', movie: null }),
    });
    open('/ABCD');

    expect(await screen.findByText(/Waiting for the others/)).toBeTruthy();
    expect(FakeEventSource.last?.url).toBe('http://localhost:3000/api/sessions/ABCD/events?token=tok');
    matched = true;
    FakeEventSource.last!.emit('match');
    expect(await screen.findByRole('heading', { name: "It's a match! Watch it on" })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Movie 7' })).toBeTruthy();
  });

  it("keeps the vote buttons enabled while another member's vote reloads the session", async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let currentCalls = 0;
    let release!: () => void;
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': async () => {
        if (++currentCalls > 1) await new Promise<void>((resolve) => (release = resolve));
        return { status: 'movie', movie: movie(1) };
      },
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    FakeEventSource.last!.emit('pool_changed');
    await waitFor(() => expect(currentCalls).toBe(2));
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: 'Decline' }) as HTMLButtonElement).disabled).toBe(false);
    release();
  });

  it('ignores a reload that finishes after your own vote', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let currentCalls = 0;
    let release!: () => void;
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': async () => {
        const call = ++currentCalls;
        // After the vote the server hands out movie 2, as a later reload would see.
        if (call > 2) return { status: 'movie', movie: movie(2) };
        if (call === 2) await new Promise<void>((resolve) => (release = resolve));
        return { status: 'movie', movie: movie(1) };
      },
      'POST /sessions/{code}/votes': () => ({ status: 'movie', movie: movie(2) }),
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    FakeEventSource.last!.emit('pool_changed');
    await waitFor(() => expect(currentCalls).toBe(2));
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await screen.findByRole('heading', { name: 'Movie 2' });
    release();
    await waitFor(() => expect(currentCalls).toBe(3));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole('heading', { name: 'Movie 2' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Movie 1' })).toBeNull();
  });

  it('reloads again when a live event arrived during your own vote', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let sessionCalls = 0;
    let releaseVote!: () => void;
    let releaseEvent!: () => void;
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': async () => {
        const call = ++sessionCalls;
        if (call === 2) {
          // The live event's reload, which finishes only after the vote did.
          await new Promise<void>((resolve) => (releaseEvent = resolve));
          return sessionView({ status: 'matched', match: movie(7) });
        }
        return call >= 4 ? sessionView({ status: 'matched', match: movie(7) }) : sessionView();
      },
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
      'POST /sessions/{code}/votes': async () => {
        await new Promise<void>((resolve) => (releaseVote = resolve));
        return { status: 'movie', movie: movie(2) };
      },
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(releaseVote).toBeTypeOf('function'));
    FakeEventSource.last!.emit('match');
    await waitFor(() => expect(sessionCalls).toBe(2));
    releaseVote();
    await screen.findByRole('heading', { name: 'Movie 2' });
    releaseEvent();

    expect(await screen.findByRole('heading', { name: 'Movie 7' })).toBeTruthy();
  });

  it("shows the movie's logo and takes the screen's colours from it", async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: { ...movie(1), logoUrl: 'https://image.tmdb.org/l1.png' } }),
    });
    open('/ABCD');

    const heading = await screen.findByRole('heading', { name: 'Movie 1' });
    const logo = heading.querySelector('img')!;
    // Through the API, since TMDB's image server doesn't reliably allow CORS.
    expect(new URL(logo.getAttribute('src')!).pathname).toBe('/api/images/logos/l1.png');
    // The colours read the same logo with CORS; a plain <img> request for it
    // would leave the browser a cached copy the canvas can't read.
    expect(logo.getAttribute('crossorigin')).toBe('anonymous');
    const main = document.querySelector('main')!;
    await waitFor(() => expect(main.style.getPropertyValue('--accent')).toBe('#ff8800'));
    expect(main.style.getPropertyValue('--ink')).toBe('#ffc488');
  });

  it("shows the movie's cast and crew", async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const credits = {
      directors: ['Greta Gerwig'],
      writers: ['Greta Gerwig', 'Noah Baumbach'],
      music: [],
      cast: [{ name: 'Margot Robbie', character: 'Barbie', profileUrl: 'https://image.tmdb.org/margot.jpg' }],
    };
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: { ...movie(1), credits } }),
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    expect(screen.getByText('Director').nextElementSibling?.textContent).toBe('Greta Gerwig');
    expect(screen.getByText('Writer').nextElementSibling?.textContent).toBe('Greta Gerwig, Noah Baumbach');
    expect(screen.queryByText('Music')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Cast' })).toBeTruthy();
    const actor = screen.getByText('Margot Robbie').closest('li')!;
    expect(actor.textContent).toContain('Barbie');
    expect(actor.querySelector('img')?.getAttribute('src')).toBe('https://image.tmdb.org/margot.jpg');
  });

  it("shows the movie's genres and original language in the user's language, and its countries of origin as codes", async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({
        status: 'movie',
        movie: { ...movie(1), genres: ['Comedy', 'Adventure'], originCountries: ['US', 'GB'], originalLanguage: 'fr' },
      }),
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    expect(screen.getByText('Comedy, Adventure').tagName).toBe('P');
    expect(screen.queryByText('Genre')).toBeNull();
    expect(screen.getByText('US, GB', { selector: 'li' })).toBeTruthy();
    expect(screen.getByText('French', { selector: 'li' })).toBeTruthy();
  });

  it('asks before leaving and only leaves once confirmed', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ you: guest, members: [member, guest] }),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
      'DELETE /sessions/{code}/members/me': () => new Response(null, { status: 204 }),
    });
    open('/ABCD');
    await screen.findByRole('heading', { name: 'Movie 1' });
    const left = () => calls.some((c) => c.route === 'DELETE /sessions/ABCD/members/me');

    await userEvent.click(screen.getByRole('button', { name: 'Leave session' }));
    expect(screen.getByRole('dialog', { name: 'Leave this session?' })).toBeTruthy();
    expect(screen.getByText(/you can't join this session again/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(left()).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: 'Leave session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(location.pathname).toBe('/'));
    expect(left()).toBe(true);
    expect(localStorage.getItem('pick-a-flick:session:ABCD')).toBeNull();
  });

  it('sends a member whose token stopped working to the unauthorized page', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'old');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => Response.json({ error: 'unauthorized', message: 'Unknown' }, { status: 401 }),
    });
    open('/ABCD');
    expect(await screen.findByRole('heading', { name: 'Unauthorized!' })).toBeTruthy();
    expect(document.body.dataset.theme).toBe('e401');
    expect(localStorage.getItem('pick-a-flick:session:ABCD')).toBeNull();
  });

  it('lets the host load more movies when the pool runs out', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'exhausted', canLoadMore: true }),
      'POST /sessions/{code}/load-more': () => sessionView(),
    });
    open('/ABCD');
    fireEvent.click(await screen.findByRole('button', { name: 'Load the next 250 movies' }));
    expect(document.body.dataset.theme).toBe('nomatch');
    await waitFor(() => expect(calls.some((c) => c.route === 'POST /sessions/ABCD/load-more')).toBe(true));
  });
});

describe('not found', () => {
  it('shows the not found page for any other address', () => {
    fakeApi({ 'GET /catalog/languages': () => languages });
    open('/no/such/page');
    expect(screen.getByRole('heading', { name: 'Not found!' })).toBeTruthy();
    expect(document.body.dataset.theme).toBe('e404');
    expect(screen.getByRole('link', { name: 'Go to homepage' }).getAttribute('href')).toBe('/');
  });
});

describe('create, more', () => {
  const regions = [
    { code: 'US', name: 'United States', kidsMode: true },
    { code: 'BR', name: 'Brazil', kidsMode: false },
  ];

  it('starts over with services and Kids Mode for a new region', async () => {
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /catalog/regions': () => regions,
      'GET /catalog/providers': (request) =>
        new URL(request.url).searchParams.get('region') === 'BR'
          ? [{ id: 99, name: 'Globoplay', logoUrl: null }]
          : [{ id: 8, name: 'Netflix', logoUrl: null }],
    });
    open('/create');

    await userEvent.click(await screen.findByLabelText('Netflix'));
    const submit = screen.getByRole('button', { name: 'Create session' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(false);

    expect(screen.getByRole('option', { name: '🇧🇷 Brazil' })).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText('Watching in'), 'BR');
    expect(await screen.findByLabelText('Globoplay')).toBeTruthy();
    expect(calls.map((c) => c.route)).toContain('GET /catalog/providers');
    expect(submit.disabled).toBe(true);
    expect(screen.queryByLabelText('Children watching?')).toBeNull();
  });

  it('sends Shuffle and shows why creating failed', async () => {
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /catalog/regions': () => regions,
      'GET /catalog/providers': () => [{ id: 8, name: 'Netflix', logoUrl: null }],
      'POST /sessions': () =>
        Response.json({ error: 'unprocessable', message: 'No movies match these Session Settings' }, { status: 422 }),
    });
    open('/create');

    await userEvent.type(await screen.findByLabelText('Your name'), '  Rudy  ');
    await userEvent.click(screen.getByLabelText('Netflix'));
    await userEvent.click(screen.getByLabelText('Shuffle movies'));
    await userEvent.click(screen.getByRole('button', { name: 'Create session' }));

    expect((await screen.findByRole('alert')).textContent).toContain('No movies match these Session Settings');
    expect(location.pathname).toBe('/create');
    expect(calls.find((c) => c.route === 'POST /sessions')?.body).toMatchObject({
      nickname: 'Rudy',
      settings: { shuffle: true },
    });
    expect((screen.getByRole('button', { name: 'Create session' }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('join, more', () => {
  it('joins with the chosen name and shows the lobby', async () => {
    const guest = { id: 'm2', nickname: 'Sam', language: 'en-US', isHost: false };
    const lobby = sessionView({ status: 'lobby', you: guest, members: [member, guest] });
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'POST /sessions/{code}/members': () => ({ token: 'sam-token', session: lobby }),
      'GET /sessions/{code}': () => lobby,
    });
    open('/abcd');

    expect(screen.getByText('Session code')).toBeTruthy();
    expect(screen.getByText('ABCD')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'invite via shared link' })).toBeNull();
    await userEvent.type(screen.getByLabelText('Your name'), 'Sam');
    await userEvent.click(screen.getByRole('button', { name: 'Join session' }));

    expect(await screen.findByText('Waiting for the host to start.')).toBeTruthy();
    expect(calls.find((c) => c.route === 'POST /sessions/ABCD/members')?.body).toEqual({ nickname: 'Sam', language: 'en-US' });
    expect(localStorage.getItem('pick-a-flick:session:ABCD')).toBe('sam-token');
    expect(calls.find((c) => c.route === 'GET /sessions/ABCD')?.authorization).toBe('Bearer sam-token');
  });

  it('explains that an unknown code may have expired', async () => {
    fakeApi({
      'GET /catalog/languages': () => languages,
      'POST /sessions/{code}/members': () => Response.json({ error: 'not_found', message: 'Session not found' }, { status: 404 }),
    });
    open('/WXYZ');
    await userEvent.type(screen.getByLabelText('Your name'), 'Sam');
    await userEvent.click(screen.getByRole('button', { name: 'Join session' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('There is no session with code WXYZ. It may have expired.');
    expect(alert.dataset['kind']).toBe('error');
  });

  it('shows any other failure as it is', async () => {
    fakeApi({
      'GET /catalog/languages': () => languages,
      'POST /sessions/{code}/members': () => Response.json({ error: 'conflict', message: 'That nickname is already taken' }, { status: 409 }),
    });
    open('/ABCD');
    await userEvent.type(screen.getByLabelText('Your name'), 'Rudy');
    await userEvent.click(screen.getByRole('button', { name: 'Join session' }));
    expect((await screen.findByRole('alert')).textContent).toContain('That nickname is already taken');
  });
});

describe('lobby', () => {
  it('lets the Host start, then shows the first movie', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let started = false;
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: started ? 'voting' : 'lobby' }),
      'POST /sessions/{code}/start': () => {
        started = true;
        return sessionView();
      },
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
    });
    open('/ABCD');

    expect(document.body.dataset.theme).toBe('join');
    await userEvent.click(await screen.findByRole('button', { name: 'Start voting' }));
    expect(await screen.findByRole('heading', { name: 'Movie 1' })).toBeTruthy();
    expect(calls.map((c) => c.route)).toContain('POST /sessions/ABCD/start');
    expect(document.body.dataset.theme).toBe('vote');
  });

  it('shows newcomers as soon as the stream says they joined', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const members = [member];
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby', members: [...members] }),
    });
    open('/ABCD');

    await screen.findByText('Rudy');
    members.push({ id: 'm2', nickname: 'Sam', language: 'en-US', isHost: false });
    FakeEventSource.last!.emit('member_joined');
    expect(await screen.findByText('Sam')).toBeTruthy();
  });

  it('copies the invite link where the browser cannot share', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    const writeText = vi.fn(async () => { });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    open('/ABCD');

    await userEvent.click(await screen.findByRole('button', { name: 'invite via shared link' }));
    expect(writeText).toHaveBeenCalledWith('http://localhost:3000/ABCD');
    expect((await screen.findByRole('status')).textContent).toBe('Link copied');
  });

  it('shows the invite link to copy where there is no share sheet or clipboard', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    open('/ABCD');

    await userEvent.click(await screen.findByRole('button', { name: 'invite via shared link' }));
    const link = (await screen.findByRole('textbox', { name: 'invite via shared link' })) as HTMLInputElement;
    expect(link.value).toBe('http://localhost:3000/ABCD');
  });

  it('shows the invite link to copy when the clipboard refuses', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    const writeText = vi.fn(async () => {
      throw new Error('denied');
    });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    open('/ABCD');

    await userEvent.click(await screen.findByRole('button', { name: 'invite via shared link' }));
    const link = (await screen.findByRole('textbox', { name: 'invite via shared link' })) as HTMLInputElement;
    expect(link.value).toBe('http://localhost:3000/ABCD');
    expect(screen.queryByText('Link copied')).toBeNull();
  });

  it("opens the device's share sheet where it can", async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    const share = vi.fn(async () => { });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    open('/ABCD');

    await userEvent.click(await screen.findByRole('button', { name: 'invite via shared link' }));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: 'http://localhost:3000/ABCD', text: 'Pick a movie with us: http://localhost:3000/ABCD' }));
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });

  it('closes the event stream on leaving the screen', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    const { unmount } = open('/ABCD');
    await screen.findByRole('button', { name: 'Start voting' });
    const stream = FakeEventSource.last!;
    unmount();
    expect(stream.closed).toBe(true);
  });
});

describe('session, more', () => {
  it('tells the API when the Member picks another language, and reloads', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let lang = 'en-US';
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: { ...movie(1), title: lang === 'nl' ? 'Film 1' : 'Movie 1' } }),
      'PATCH /sessions/{code}/members/me': async (request) => {
        lang = ((await request.json()) as { language: string }).language;
        return sessionView();
      },
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'nl');
    expect(await screen.findByRole('heading', { name: 'Film 1' })).toBeTruthy();
    expect(calls.find((c) => c.route === 'PATCH /sessions/ABCD/members/me')?.body).toEqual({ language: 'nl' });
    expect(await screen.findByRole('button', { name: 'Wil ik zien' })).toBeTruthy();
  });

  it('shows a failed vote and lets the Member try again', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let fail = true;
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
      'POST /sessions/{code}/votes': () =>
        fail ? Response.json({ error: 'internal', message: 'Something broke' }, { status: 500 }) : { status: 'movie', movie: movie(2) },
    });
    open('/ABCD');

    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Something broke');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());

    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('heading', { name: 'Movie 2' })).toBeTruthy();
  });

  it('says the lobby can be rejoined before the start, and not after', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby', you: guest, members: [member, guest] }),
    });
    open('/ABCD');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave session' }));
    expect(screen.getByText('You can join again with the session code while the host hasn\'t started voting.')).toBeTruthy();
  });

  it('tells the Host who becomes host when they leave the lobby', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const third = { ...guest, id: 'm3', nickname: 'Kim' };
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby', members: [member, guest, third] }),
    });
    open('/ABCD');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave session' }));
    expect(screen.getByText('Sam becomes the host. You can join again with the session code while voting hasn\'t started.')).toBeTruthy();
  });

  it('tells the Host who becomes host when they leave during voting', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ members: [member, guest] }),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
    });
    open('/ABCD');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave session' }));
    expect(screen.getByText('Voting has started, so you can\'t join this session again. Sam becomes the host.')).toBeTruthy();
  });

  it('says leaving ends the session for the last one in it', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    open('/ABCD');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave session' }));
    expect(screen.getByText('You\'re the only one here, so leaving ends this session.')).toBeTruthy();
  });

  it('shows the Match with a way to leave', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'matched', match: { ...movie(4), services: [{ id: 8, name: 'Netflix', logoUrl: null }] } }),
    });
    open('/ABCD');
    expect(await screen.findByRole('heading', { name: "It's a match! Watch it on" })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Movie 4' })).toBeTruthy();
    expect(screen.queryByText('Everybody approved this one:')).toBeNull();
    expect(screen.getByRole('button', { name: 'Leave session' })).toBeTruthy();
    expect(document.body.dataset.theme).toBe('vote');
  });

  it('marks the poster ready once it has loaded', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const loads: Array<() => void> = [];
    vi.stubGlobal('Image', class {
      crossOrigin = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_url: string) {
        loads.push(() => this.onload?.());
      }
    });
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: { ...movie(1), posterUrl: 'https://image.tmdb.org/p1.jpg' } }),
    });
    open('/ABCD');

    await screen.findByRole('heading', { name: 'Movie 1' });
    const main = document.querySelector('main')!;
    expect(main.dataset.poster).toBe('loading');
    loads.forEach((load) => load());
    await waitFor(() => expect(main.dataset.poster).toBe('ready'));
  });

  it('shows the closest call when the pool ran out', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ status: 'exhausted' }),
      'GET /sessions/{code}/closest': () => ({ movie: movie(5), approvals: 1, members: 2 }),
    });
    open('/ABCD');
    await userEvent.click(await screen.findByRole('button', { name: 'See the closest call' }));
    expect(await screen.findByText('1 of 2 approved')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Movie 5' })).toBeTruthy();
  });
});

describe('remembered movies', () => {
  const remembered = () => Object.keys(JSON.parse(localStorage.getItem('pick-a-flick:remembered') ?? '{}')).map(Number);
  const seed = (...ids: number[]) =>
    localStorage.setItem('pick-a-flick:remembered', JSON.stringify(Object.fromEntries(ids.map((id) => [id, Date.now()]))));

  it('sends remembered movies when creating a session', async () => {
    seed(3, 9);
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /catalog/regions': () => [{ code: 'US', name: 'United States', kidsMode: false }],
      'GET /catalog/providers': () => [{ id: 8, name: 'Netflix', logoUrl: null }],
      'POST /sessions': () => ({ token: 'tok', session: sessionView({ status: 'lobby' }) }),
      'GET /sessions/{code}': () => sessionView({ status: 'lobby' }),
    });
    open('/create');
    await userEvent.type(await screen.findByLabelText('Your name'), 'Rudy');
    await userEvent.click(screen.getByLabelText('Netflix'));
    await userEvent.click(screen.getByRole('button', { name: 'Create session' }));
    await waitFor(() => expect(location.pathname).toBe('/ABCD'));
    expect((calls.find((c) => c.route === 'POST /sessions')?.body as { excluded: number[] }).excluded.sort()).toEqual([3, 9]);
  });

  it('sends remembered movies when joining', async () => {
    seed(5);
    const lobby = sessionView({ status: 'lobby', you: guest, members: [member, guest] });
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'POST /sessions/{code}/members': () => ({ token: 'sam-token', session: lobby }),
      'GET /sessions/{code}': () => lobby,
    });
    open('/abcd');
    await userEvent.type(screen.getByLabelText('Your name'), 'Sam');
    await userEvent.click(screen.getByRole('button', { name: 'Join session' }));
    await screen.findByText('Waiting for the host to start.');
    expect(calls.find((c) => c.route === 'POST /sessions/ABCD/members')?.body).toEqual({
      nickname: 'Sam',
      language: 'en-US',
      excluded: [5],
    });
  });

  it('remembers a declined movie but not an approved one', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let next = 1;
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
      'POST /sessions/{code}/votes': () => ({ status: 'movie', movie: movie(++next) }),
    });
    open('/ABCD');
    await screen.findByRole('heading', { name: 'Movie 1' });
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await screen.findByRole('heading', { name: 'Movie 2' });
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
    await screen.findByRole('heading', { name: 'Movie 3' });
    expect(remembered()).toEqual([2]);
  });

  it('remembers the match', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    let matched = false;
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => (matched ? sessionView({ status: 'matched', match: movie(7) }) : sessionView()),
      'GET /sessions/{code}/current': () => ({ status: 'waiting', movie: null }),
    });
    open('/ABCD');
    await screen.findByText(/Waiting for the others/);
    matched = true;
    FakeEventSource.last!.emit('match');
    await screen.findByRole('heading', { name: 'Movie 7' });
    expect(remembered()).toEqual([7]);
  });

  it('shows progress through the real pool size', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView({ poolSize: 10, moviesLeft: 5 }),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
    });
    open('/ABCD');
    await screen.findByRole('heading', { name: 'Movie 1' });
    expect((document.querySelector('[class*="progress"]') as HTMLElement).style.width).toBe('50%');
  });
});

describe('Forget my declines', () => {
  it('is offered on Home, not while voting', async () => {
    localStorage.setItem('pick-a-flick:remembered', JSON.stringify({ 4: Date.now() }));
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
      'GET /sessions/{code}/current': () => ({ status: 'movie', movie: movie(1) }),
    });
    const { unmount } = open('/');
    expect(await screen.findByRole('button', { name: 'Forget my declines' })).toBeTruthy();
    unmount();

    open('/ABCD');
    await screen.findByRole('heading', { name: 'Movie 1' });
    expect(screen.queryByRole('button', { name: 'Forget my declines' })).toBeNull();
  });
});
