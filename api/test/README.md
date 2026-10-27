# API tests

Vitest, run with `npm test` from `api/`. The tests that need Redis use `REDIS_URL` (default `localhost:6379`), each file in a database of its own so they can run in parallel.

- `session.test.ts`: the Session rules in `src/domain/`, with no Redis.
- `api.test.ts`: the whole app over HTTP against a real Redis (database 15, flushed between tests), with TMDB faked: whole Sessions, the event stream, and the error answers.
- `sessionStore.test.ts`: Session codes, expiry and the WATCH/MULTI retries, against Redis (database 14).
- `bus.test.ts`: events crossing from one API instance to another through Redis pub/sub.
- `tmdbClient.test.ts`: the requests the TMDB client sends and how it reads the answers, with `fetch` stubbed.
- `kids.test.ts`: which regions get Kids Mode.
- `credits.test.ts`, `facts.test.ts`: how TMDB's credits and details become a Movie's `credits` and facts.
- `images.test.ts`: the logo proxy.
- `language.test.ts`: the language fallback chain.
- `fakes.ts`: test movies and a fake `MovieSource`, since TMDB is never called in tests. `redis.ts`: the Redis URL for a test file's database.

The browser end-to-end tests, which run this API for real, are in [`../../e2e/`](../../e2e/).
