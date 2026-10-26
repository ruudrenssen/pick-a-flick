import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { setLanguage } from '../src/i18n';
import { FakeEventSource, fakeApi, languages } from './fakeApi';

// jsdom can't decode images, so the logo's colours are stubbed.
vi.mock('../src/logoColours', () => ({
  logoColours: async () => ({ accent: '#ff8800', inkLabel: '#ff8800', ink: '#ffc488' }),
}));

const movie = (id: number) => ({
  id,
  title: `Movie ${id}`,
  overview: `About movie ${id}`,
  releaseDate: '2024-05-01',
  posterUrl: null,
  voteAverage: 7.25,
  logoUrl: null as string | null,
  credits: { directors: [] as string[], writers: [] as string[], music: [] as string[], cast: [] as Array<{ name: string; character: string; profileUrl: string | null }> },
  genres: [] as string[],
  originCountries: [] as string[],
  originalLanguage: null as string | null,
});

const member = { id: 'm1', nickname: 'Rudy', language: 'en-US', isHost: true };
const sessionView = (overrides: object = {}) => ({
  code: 'ABCD',
  status: 'voting',
  settings: { region: 'NL', providers: [8], kidsMode: false, shuffle: false },
  you: member,
  members: [member],
  moviesLeft: 250,
  canLoadMore: false,
  match: null,
  ...overrides,
});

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
    await userEvent.click(screen.getByLabelText('Yes'));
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
    expect((await screen.findByRole('alert')).textContent).toMatch(/already started/);
  });

  it('shows the title lettering in English and the translated text otherwise', async () => {
    fakeApi({ 'GET /catalog/languages': () => languages });
    open('/ABCD');
    const heading = screen.getByRole('heading', { name: 'Join our session' });
    expect(heading.querySelector('img')).toBeTruthy();

    setLanguage('nl-NL');
    const translated = await screen.findByRole('heading', { name: 'Doe mee met onze sessie' });
    expect(translated.querySelector('img')).toBeNull();
  });

  it("shows the app's logo in every language", async () => {
    fakeApi({ 'GET /catalog/languages': () => languages });
    open('/');
    setLanguage('nl-NL');
    await screen.findByText('voor mensen die niet kunnen kiezen');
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
      'GET /sessions/{code}': () => (matched ? sessionView({ status: 'matched', match: movie(7) }) : sessionView()),
      'GET /sessions/{code}/current': () => ({ status: 'waiting', movie: null }),
    });
    open('/ABCD');

    expect(await screen.findByText(/Waiting for the others/)).toBeTruthy();
    expect(FakeEventSource.last?.url).toBe('http://localhost:3000/api/sessions/ABCD/events?token=tok');
    matched = true;
    FakeEventSource.last!.emit('match');
    expect(await screen.findByRole('heading', { name: "It's a match!" })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Movie 7' })).toBeTruthy();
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

  it("shows the movie's genres, countries of origin and original language in the user's language", async () => {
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
    expect(screen.getByText('Genre').nextElementSibling?.textContent).toBe('Comedy, Adventure');
    expect(screen.getByText('Country').nextElementSibling?.textContent).toBe('United States, United Kingdom');
    expect(screen.getByText('Language', { selector: 'dt' }).nextElementSibling?.textContent).toBe('French');
  });

  it('asks before leaving and only leaves once confirmed', async () => {
    localStorage.setItem('pick-a-flick:session:ABCD', 'tok');
    const calls = fakeApi({
      'GET /catalog/languages': () => languages,
      'GET /sessions/{code}': () => sessionView(),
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
