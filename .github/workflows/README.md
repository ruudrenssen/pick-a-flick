# CI workflows

GitHub Actions that run on every pull request and on every push to `main`.

- `api.yml`: in `api/`, type-checks and runs the tests against a Redis service container, then fails if `api/openapi.json` is out of date with the routes.
- `web.yml`: in `web/`, fails if `web/src/api/schema.d.ts` is out of date with `api/openapi.json`, then type-checks, tests and builds the web app.
- `e2e.yml`: in `e2e/`, runs the Playwright tests: the built web app in Chromium against the real API and a Redis service container, with TMDB faked. A failed run uploads the report and traces as the `playwright-report` artifact.
- `ios.yml`: on macOS, for changes to `ios/`, `locales/`, `scripts/`, `api/` or `e2e/fake-tmdb.ts`: generates the Xcode project, runs the unit tests, and runs the UI tests on the Simulator against the real API, Redis and the fake TMDB. macOS minutes cost about ten times Linux ones; the same steps run on a Mac by hand (see `ios/README.md`).

Together the two drift checks keep the API contract and the generated web client in step. Branching and merging rules are in [docs/branching-and-releases.md](../../docs/branching-and-releases.md).
