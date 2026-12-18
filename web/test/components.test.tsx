// Components on their own, for the states the whole-screen flows don't reach.
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { createSignal } from 'solid-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Closest } from '../src/api/client';
import { ErrorMessage } from '../src/components/ErrorMessage';
import { ForgetDeclines } from '../src/components/ForgetDeclines';
import { Exhausted } from '../src/components/Exhausted';
import { Facts } from '../src/components/Facts';
import { Lobby } from '../src/components/Lobby';
import { MovieCard } from '../src/components/MovieCard';
import { Services } from '../src/components/Services';
import { StarRating } from '../src/components/StarRating';
import { titleImage } from '../src/components/Title';
import { TITLES } from '../src/assets/titles';
import { setLanguage } from '../src/i18n';
import { member, movie } from './fakeApi';
import { hasRemembered, remember } from '../src/session/remembered';

beforeEach(() => setLanguage('en-US'));

describe('StarRating', () => {
  it.each([
    [9, '★★★★★'],
    [8.5, '★★★★★'],
    [7.25, '★★★★'],
    [6, '★★★'],
    [3.5, '★★'],
    [1, '★'],
    [undefined, '★'],
  ])('shows %s out of 10 as %s', (value, stars) => {
    render(() => <StarRating value={value} />);
    expect(document.body.textContent).toBe(stars);
  });

  it('follows the rating when the next movie comes up', () => {
    const [value, setValue] = createSignal(6);
    render(() => <StarRating value={value()} />);
    expect(document.body.textContent).toBe('★★★');
    setValue(9);
    expect(document.body.textContent).toBe('★★★★★');
  });
});

describe('ErrorMessage', () => {
  it('shows the message and offers a retry', async () => {
    const retry = vi.fn();
    render(() => <ErrorMessage error={new Error('TMDB is down')} onRetry={retry} />);
    expect(screen.getByRole('alert').textContent).toContain('Something went wrong: TMDB is down');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('shows anything thrown, without a retry when none is given', () => {
    render(() => <ErrorMessage error="offline" />);
    expect(screen.getByRole('alert').textContent).toBe('Something went wrong: offline');
    expect(screen.getByText('Something went wrong: offline').dataset['kind']).toBe('error');
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('Services', () => {
  const services = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, name: `Service ${i + 1}`, logoUrl: null }));

  it('shows the first twelve until "show all" is tapped', async () => {
    render(() => <Services services={() => services} providers={() => []} onToggle={() => {}} />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(12);
    await userEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(14);
    await userEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(12);
  });

  it('reports each toggle and shows what is picked', async () => {
    const [picked, setPicked] = createSignal<number[]>([2]);
    const onToggle = vi.fn((id: number, on: boolean) => setPicked((all) => (on ? [...all, id] : all.filter((p) => p !== id))));
    render(() => <Services services={() => services.slice(0, 3)} providers={picked} onToggle={onToggle} />);

    expect((screen.getByLabelText('Service 2') as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByRole('button')).toBeNull();
    await userEvent.click(screen.getByLabelText('Service 1'));
    await userEvent.click(screen.getByLabelText('Service 2'));
    expect(onToggle.mock.calls).toEqual([[1, true], [2, false]]);
    expect(picked()).toEqual([1]);
  });

  it('says so when a region has no services', () => {
    render(() => <Services services={() => []} providers={() => []} onToggle={() => {}} />);
    expect(screen.getByText('No streaming services found for this region.')).toBeTruthy();
  });
});

describe('Exhausted', () => {
  function show(props: { isHost: boolean; canLoadMore: boolean; closest?: Closest }) {
    const onLoadMore = vi.fn();
    const onClosest = vi.fn();
    render(() => (
      <Exhausted
        isHost={() => props.isHost}
        canLoadMore={() => props.canLoadMore}
        busy={() => false}
        closest={() => props.closest}
        onLoadMore={onLoadMore}
        onClosest={onClosest}
      />
    ));
    return { onLoadMore, onClosest };
  }

  it('tells a guest the Host can load more', () => {
    show({ isHost: false, canLoadMore: true });
    expect(screen.getByText('The host can load more movies.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Load the next 250 movies' })).toBeNull();
  });

  it('tells the Host when TMDB has no more movies', () => {
    show({ isHost: true, canLoadMore: false });
    expect(screen.getByText('There are no more movies for these settings.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Load the next 250 movies' })).toBeNull();
  });

  it('asks for the closest call and shows it', async () => {
    const { onClosest } = show({
      isHost: false,
      canLoadMore: false,
      closest: { movie: movie(3), approvals: 2, members: 3 },
    });
    await userEvent.click(screen.getByRole('button', { name: 'See the closest call' }));
    expect(onClosest).toHaveBeenCalledOnce();
    expect(screen.getByText('2 of 3 approved')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Movie 3' })).toBeTruthy();
  });

  it('says so when nobody approved anything', () => {
    show({ isHost: true, canLoadMore: false, closest: { movie: null, approvals: 0, members: 2 } });
    expect(screen.getByText('Nobody approved any movie.')).toBeTruthy();
  });
});

describe('Lobby', () => {
  const guest = { id: 'm2', nickname: 'Sam', language: 'en-US', isHost: false };

  function show(isHost: boolean) {
    const onStart = vi.fn();
    const onShare = vi.fn();
    render(() => (
      <Lobby
        code="ABCD"
        isHost={() => isHost}
        members={() => [member, guest]}
        you={() => (isHost ? member : guest)}
        busy={() => false}
        copied={() => false}
        manualLink={() => undefined}
        onShare={onShare}
        onStart={onStart}
      />
    ));
    return { onStart, onShare };
  }

  it('lets the Host start', async () => {
    const { onStart } = show(true);
    await userEvent.click(screen.getByRole('button', { name: 'Start voting' }));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('shows a guest the code, who is here, and that the Host starts', async () => {
    const { onShare } = show(false);
    expect(screen.getByText('ABCD')).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Rudy', 'Sam']);
    expect(screen.getByText('Waiting for the host to start.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start voting' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'invite via shared link' }));
    expect(onShare).toHaveBeenCalledOnce();
  });
});

describe('MovieCard', () => {
  it('shows the poster, release year among the facts and overview', async () => {
    render(() => <MovieCard movie={{ ...movie(1), posterUrl: 'https://image.tmdb.org/p1.jpg' }} />);
    expect(screen.getByRole('img', { name: 'Poster for Movie 1' }).getAttribute('src')).toBe('https://image.tmdb.org/p1.jpg');
    expect(screen.getByText('2024', { selector: 'li' })).toBeTruthy();
    expect(screen.getByText('About movie 1')).toBeTruthy();
  });

  it('leaves out what the movie lacks', () => {
    render(() => <MovieCard movie={{ ...movie(1), releaseDate: null }} />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByText('2024')).toBeNull();
    expect(document.querySelector('dt, li')).toBeNull();
  });

  it('puts the star rating directly above the title', () => {
    render(() => <MovieCard movie={{ ...movie(1), voteAverage: 9 }} />);
    const title = screen.getByRole('heading', { name: 'Movie 1' });
    expect(title.previousElementSibling?.textContent).toBe('★★★★★');
  });

  const services = [
    { id: 8, name: 'Netflix', logoUrl: 'https://image.tmdb.org/netflix.png' },
    { id: 337, name: 'Disney Plus', logoUrl: null },
  ];

  it('shows where the movie streams only when asked, as logos or else names', () => {
    render(() => <MovieCard movie={{ ...movie(1), services }} services />);
    expect(screen.getByRole('heading', { name: "It's a match! Watch it on" })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Netflix' }).getAttribute('src')).toBe('https://image.tmdb.org/netflix.png');
    expect(screen.getByText('Disney Plus', { selector: 'li' })).toBeTruthy();
  });

  it('leaves out the streaming services on Vote and when there are none', () => {
    render(() => <MovieCard movie={{ ...movie(1), services }} />);
    render(() => <MovieCard movie={movie(2)} services />);
    expect(screen.queryByRole('heading', { name: "It's a match! Watch it on" })).toBeNull();
  });
});

describe('Facts', () => {
  it('shows countries as their codes and names the original language', () => {
    render(() => <Facts movie={{ ...movie(1), originCountries: ['NL', 'BE'], originalLanguage: 'nl', certification: 'PG-13' }} />);
    expect(screen.getByText('PG-13', { selector: 'li' })).toBeTruthy();
    expect(screen.getByText('NL, BE', { selector: 'li' })).toBeTruthy();
    expect(screen.getByText('Dutch', { selector: 'li' })).toBeTruthy();
  });
});

describe('titleImage', () => {
  it('picks the drawing for the base language, else English, else none', () => {
    expect(titleImage(TITLES.join, 'en-US')).toBe(TITLES.join);
    expect(titleImage(TITLES.join, 'de-AT')?.webp).toMatch(/join-de\.webp/);
    expect(titleImage(TITLES.join, 'ko')?.avif).toMatch(/join-ko\.avif/);
    expect(titleImage(TITLES.join, 'ja-JP')?.webp).toMatch(/join-ja\.webp/);
    expect(titleImage(TITLES.create, 'nl-NL')?.avif).toMatch(/create-nl\.avif/);
    // No Portuguese drawing: the heading shows the translated text.
    expect(titleImage(TITLES.join, 'pt-BR')).toBeUndefined();
    expect(titleImage(TITLES.create, 'pt-BR')).toBeUndefined();
    expect(titleImage(TITLES.home, 'ja-JP')?.webp).toMatch(/home-ja\.webp/);
    expect(titleImage(TITLES.home, 'en-GB')).toBe(TITLES.home);
    expect(titleImage(TITLES.home, 'pt-BR')).toBeUndefined();
    expect(titleImage(undefined, 'en')).toBeUndefined();
  });
});

describe('ForgetDeclines', () => {
  beforeEach(() => setLanguage('en-US'));

  it('hides Forget my declines when nothing is remembered', () => {
    render(() => <ForgetDeclines />);
    expect(screen.queryByRole('button', { name: 'Forget my declines' })).toBeNull();
  });

  it('forgets declines only after confirming', async () => {
    remember(4);
    render(() => <ForgetDeclines />);
    await userEvent.click(screen.getByRole('button', { name: 'Forget my declines' }));
    expect(screen.getByText('Forget your declines?')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Keep them' }));
    expect(hasRemembered()).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Forget my declines' }));
    await userEvent.click(screen.getByRole('button', { name: 'Forget' }));
    expect(hasRemembered()).toBe(false);
    expect(screen.queryByRole('button', { name: 'Forget my declines' })).toBeNull();
  });
});
