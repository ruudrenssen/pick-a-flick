# End-to-end tests

Playwright drives the built web app in real browsers, against the real API and a real Redis. Only TMDB is faked: `fake-tmdb.ts` answers the handful of TMDB endpoints the API uses, so a run never calls the real TMDB and needs no token. Posters are served locally and every other outside request is refused (see `tests/fixtures.ts`).

Each test runs twice: on a desktop Chrome and on a phone-sized Chrome (Pixel 7).

## Run them

You need Node 22.18+ (it runs `fake-tmdb.ts` directly) and Redis on `localhost:6379`.

```sh
docker compose up -d redis         # from the repo root
(cd ../api && npm install)
(cd ../web && npm install)
npm install
npx playwright install chromium    # once
npm test
```

`npm test` starts three servers and stops them afterwards: the fake TMDB on port 3901, the API on 3900, and the built web app (`vite preview`) on 4173, which proxies `/api` to the API. Locally a server that is already running on its port is reused. The API uses Redis database 12, which is emptied at the start of every run; set `REDIS_URL` to use another server or database.

`npx playwright test --ui` opens Playwright's UI to watch or step through a test. A failed run keeps a trace in `test-results/`; `npx playwright show-trace <file>` opens it.

## What's here

- `tests/session.spec.ts`: whole Sessions, often with two people in their own browsers: creating, joining by link and by code, the live lobby, voting to a Match, leaving, running out of movies, and switching language.
- `tests/fixtures.ts`: the second browser, the offline image routes, and helpers to create and join a Session.
- `fake-tmdb.ts`: the stand-in TMDB. Regions BE, NL and US; Belgium has only two movies so a Session runs out quickly. Dutch requests get Dutch titles. Every movie streams on Netflix and Disney Plus, so the Match shows only the one the Host picked.
- `global-setup.ts`: empties the Redis database before a run. `env.ts`: which database that is.
- `playwright.config.ts`: the browsers and the three servers.
