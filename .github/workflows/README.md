# CI workflows

GitHub Actions that run on every pull request and on every push to `main`.

- `api.yml`: in `api/`, type-checks and runs the tests against a Redis service container, then fails if `api/openapi.json` is out of date with the routes.
- `web.yml`: in `web/`, fails if `web/src/api/schema.d.ts` is out of date with `api/openapi.json`, then type-checks, tests and builds the web app.

Together the two drift checks keep the API contract and the generated web client in step. Branching and merging rules are in [docs/branching-and-releases.md](../../docs/branching-and-releases.md).
