import { test as base, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

// A tiny PNG that stands in for every TMDB poster.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** Serves TMDB images locally and refuses every other outside request. */
export async function offline(context: BrowserContext): Promise<void> {
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) =>
    new URL(route.request().url()).hostname === 'image.tmdb.org'
      ? route.fulfill({ contentType: 'image/png', body: PNG })
      : route.abort(),
  );
}

/** Another person on their own device: a fresh browser context. */
export async function otherMember(browser: Browser, options: { locale?: string } = {}): Promise<Page> {
  const context = await browser.newContext({ locale: options.locale ?? 'en-US', serviceWorkers: 'block' });
  await offline(context);
  return context.newPage();
}

export const test = base.extend<{ guest: Page }>({
  context: async ({ context }, use) => {
    await offline(context);
    await use(context);
  },
  // A second Member, in a browser of their own.
  guest: async ({ browser }, use) => {
    const page = await otherMember(browser);
    await use(page);
    await page.context().close();
  },
});

export { expect };

/** Creates a Session from the home screen and returns its code. `region` is an ISO 3166-1 code. */
export async function createSession(page: Page, options: { nickname?: string; region?: string } = {}): Promise<string> {
  await page.goto('/');
  await page.getByRole('link', { name: 'Create a session' }).click();
  await page.getByLabel('Your name').fill(options.nickname ?? 'Rudy');
  if (options.region) await page.getByLabel('Watching in').selectOption(options.region);
  await page.getByLabel('Netflix').check();
  await page.getByRole('button', { name: 'Create session' }).click();
  await expect(page).toHaveURL(/\/[A-Z]{4}$/);
  return new URL(page.url()).pathname.slice(1);
}

/** Joins a Session through its share link. */
export async function join(page: Page, code: string, nickname: string): Promise<void> {
  await page.goto(`/${code}`);
  await page.getByLabel('Your name').fill(nickname);
  await page.getByRole('button', { name: 'Join session' }).click();
}

/** The movie this Member is voting on, by its title. */
export const movieTitle = (page: Page) => page.locator('article h2');
