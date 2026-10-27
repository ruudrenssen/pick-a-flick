import { defineConfig, devices } from '@playwright/test';
import { REDIS_URL } from './env.ts';

// Three servers: the fake TMDB, the real API on a Redis database of its own,
// and the built web app, whose preview server proxies /api to that API.
const TMDB_PORT = 3901;
const API_PORT = 3900;
const WEB_PORT = 4173;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './global-setup.ts',
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    locale: 'en-US',
    // The service worker would cache the app between tests.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node fake-tmdb.ts',
      url: `http://127.0.0.1:${TMDB_PORT}/health`,
      env: { FAKE_TMDB_PORT: String(TMDB_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npx tsx src/server.ts',
      cwd: '../api',
      url: `http://127.0.0.1:${API_PORT}/health`,
      env: {
        PORT: String(API_PORT),
        REDIS_URL,
        TMDB_TOKEN: 'e2e',
        TMDB_BASE_URL: `http://127.0.0.1:${TMDB_PORT}`,
      },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && npx vite preview --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      cwd: '../web',
      url: `http://127.0.0.1:${WEB_PORT}`,
      env: { API_URL: `http://127.0.0.1:${API_PORT}` },
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
