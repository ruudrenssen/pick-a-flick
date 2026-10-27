# API tests

Vitest, run with `npm test` from `api/`.

- `session.test.ts`: the Session rules in `src/domain/`, with no Redis.
- `api.test.ts`: the whole app over HTTP against a real Redis (database 15, flushed between tests), with TMDB faked.
- `credits.test.ts`, `facts.test.ts`: how TMDB's credits and details become a Movie's `credits` and facts.
- `images.test.ts`: the logo proxy.
- `language.test.ts`: the language fallback chain.
- `fakes.ts`: test movies and a fake `MovieSource`, since TMDB is never called in tests.
