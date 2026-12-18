// Whole Sessions, played by several people in their own browsers.
import { createSession, expect, join, movieTitle, otherMember, test } from './fixtures.ts';

test('two people pick a movie together', async ({ page, guest }) => {
  const code = await createSession(page);
  await expect(page.getByText(code, { exact: true })).toBeVisible();

  await join(guest, code, 'Sam');
  await expect(guest.getByText('Waiting for the host to start.')).toBeVisible();
  // The Host hears about Sam over the live event stream.
  await expect(page.getByRole('listitem').filter({ hasText: 'Sam' })).toBeVisible();

  await page.getByRole('button', { name: 'Start voting' }).click();
  await expect(movieTitle(page)).toHaveText(/^Movie \d+$/);
  await expect(movieTitle(guest)).toHaveText(/^Movie \d+$/);
  // The poster is the screen's artwork, faded in once it has loaded.
  await expect(page.locator('main')).toHaveAttribute('data-poster', 'ready');

  const approved = await movieTitle(page).textContent();
  await page.getByRole('button', { name: 'Approve' }).click();

  // Sam is handed the approved movie next, unless already holding another one.
  if ((await movieTitle(guest).textContent()) !== approved) {
    await guest.getByRole('button', { name: 'Decline' }).click();
    await expect(movieTitle(guest)).toHaveText(approved!);
  }
  await guest.getByRole('button', { name: 'Approve' }).click();

  for (const member of [page, guest]) {
    await expect(movieTitle(member)).toHaveText(approved!);
    // The Match has no intro line, and Leave session stays in the header.
    await expect(member.getByText('Everybody approved this one:')).toHaveCount(0);
    await expect(member.locator('header').getByRole('button', { name: 'Leave session' })).toBeVisible();
    // "It's a match!" heads the services, and only the Host's: the movie is on Disney Plus too, but nobody picked it.
    await expect(member.getByRole('heading', { name: "It's a match! Watch it on", exact: true })).toBeVisible();
    await expect(member.getByRole('listitem').filter({ hasText: 'Netflix' })).toBeVisible();
    await expect(member.getByText('Disney Plus')).toHaveCount(0);
  }
});

test('the movie card shows what TMDB knows about the movie', async ({ page }) => {
  await createSession(page);
  await page.getByRole('button', { name: 'Start voting' }).click();

  await expect(movieTitle(page)).toHaveText('Movie 1');
  await expect(page.getByText('The story of movie 1.')).toBeVisible();
  await expect(page.getByText('2024', { exact: true })).toBeVisible();
  await expect(page.getByText('PG-13', { exact: true })).toBeVisible();
  // While voting the facts sit at the top of the screen, above the card, and Leave session sits in the header.
  await expect(page.locator('article').getByText('2024', { exact: true })).toHaveCount(0);
  await expect(page.locator('header').getByRole('button', { name: 'Leave session' })).toBeVisible();
  await expect(page.locator('dt', { hasText: 'Director' }).locator('+ dd')).toHaveText('Director 1');
  await expect(page.getByText('Comedy', { exact: true })).toBeVisible();
  await expect(page.locator('dt', { hasText: 'Genre' })).toHaveCount(0);
  await expect(page.getByText('Actor 1')).toBeVisible();

  // The star rating sits centred directly above the title.
  const rating = page.getByText('★★★★', { exact: true });
  await expect(rating).toBeVisible();
  const stars = (await rating.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().toJSON();
  })) as DOMRect;
  const title = (await movieTitle(page).boundingBox())!;
  expect(stars.y + stars.height).toBeLessThanOrEqual(title.y);
  expect(Math.abs(stars.x + stars.width / 2 - (title.x + title.width / 2))).toBeLessThan(2);

  // Decline and Approve keep a button's own height, however short the card.
  const buttonHeight = await page.locator('main').evaluate((main) => {
    const button = main.appendChild(document.createElement('button'));
    const height = button.getBoundingClientRect().height;
    button.remove();
    return height;
  });
  for (const name of ['Decline', 'Approve']) {
    expect((await page.getByRole('button', { name }).boundingBox())!.height).toBeCloseTo(buttonHeight, 0);
  }
});

test('a reload keeps you in your Session', async ({ page }) => {
  const code = await createSession(page);
  await page.reload();
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start voting' })).toBeVisible();
});

test('the Host role passes on when the Host leaves', async ({ page, guest }) => {
  const code = await createSession(page);
  await join(guest, code, 'Sam');
  await expect(guest.getByText('Waiting for the host to start.')).toBeVisible();

  await page.getByRole('button', { name: 'Leave session' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await expect(guest.getByRole('button', { name: 'Start voting' })).toBeVisible();
  await expect(guest.getByRole('listitem')).toHaveText(['Sam']);
});

test('nobody can join once voting has started', async ({ page, browser }) => {
  const code = await createSession(page);
  await page.getByRole('button', { name: 'Start voting' }).click();
  await expect(movieTitle(page)).toBeVisible();

  const late = await otherMember(browser);
  await join(late, code, 'Late');
  await expect(late.getByRole('alert')).toHaveText('This session has already started, so nobody can join anymore.');
  await late.context().close();
});

test('an unknown code is explained', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Code').fill('zzzz');
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page).toHaveURL(/\/ZZZZ$/);

  await page.getByLabel('Your name').fill('Sam');
  await page.getByRole('button', { name: 'Join session' }).click();
  await expect(page.getByRole('alert')).toHaveText('There is no session with code ZZZZ. It may have expired.');

  // Leave session in the header goes back home.
  await page.locator('header').getByRole('link', { name: 'Leave session' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('running out of movies shows the closest call', async ({ page }) => {
  // The fake TMDB has only two movies in Belgium.
  await createSession(page, { region: 'BE' });
  await page.getByRole('button', { name: 'Start voting' }).click();
  for (const title of ['Movie 1', 'Movie 2']) {
    await expect(movieTitle(page)).toHaveText(title);
    await page.getByRole('button', { name: 'Decline' }).click();
  }

  await expect(page.getByRole('heading', { name: 'No match yet' })).toBeVisible();
  await expect(page.getByText('There are no more movies for these settings.')).toBeVisible();
  await page.getByRole('button', { name: 'See the closest call' }).click();
  await expect(page.getByText('Nobody approved any movie.')).toBeVisible();
});

test('a Member reads labels and movies in their own language', async ({ page }) => {
  await createSession(page);
  await page.getByRole('button', { name: 'Start voting' }).click();
  await expect(movieTitle(page)).toHaveText('Movie 1');

  await page.getByLabel('Language').selectOption({ label: 'Dutch' });
  await expect(movieTitle(page)).toHaveText('Film 1');
  await expect(page.getByText('Het verhaal van film 1.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Wil ik zien' })).toBeVisible();

  // The choice is remembered on this device.
  await page.reload();
  await expect(movieTitle(page)).toHaveText('Film 1');
});

test('the browser language is the default', async ({ browser }) => {
  const page = await otherMember(browser, { locale: 'nl-NL' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl-NL');
  await expect(page.getByRole('link', { name: 'Nieuwe sessie' })).toBeVisible();
  await page.context().close();
});

test('a declined movie stays out of the next Session on the same phone', async ({ page }) => {
  await createSession(page);
  await page.getByRole('button', { name: 'Start voting' }).click();
  await expect(movieTitle(page)).toHaveText('Movie 1');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(movieTitle(page)).toHaveText('Movie 2');
  await page.getByRole('button', { name: 'Leave session' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await createSession(page);
  await page.getByRole('button', { name: 'Start voting' }).click();
  await expect(movieTitle(page)).toHaveText('Movie 2');
  await page.getByRole('button', { name: 'Leave session' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave', exact: true }).click();

  // Once forgotten, the declined movie comes back.
  await page.getByRole('button', { name: 'Forget my declines' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Forget', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Forget my declines' })).toHaveCount(0);
  await createSession(page);
  await page.getByRole('button', { name: 'Start voting' }).click();
  await expect(movieTitle(page)).toHaveText('Movie 1');
});
