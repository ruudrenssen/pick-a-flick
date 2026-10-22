# Pick a Flick web app

The progressive web app for Pick a Flick, built with SolidJS and Vite. It's unstyled on purpose for now: usability and stability first, then design tokens.

## Run it

Start the API first (see [api/README.md](../api/README.md)), then:

```sh
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api/*` to the API on port 3000 (set `API_URL` to change that). In production, Caddy does the same.

## The API client

`src/api/schema.d.ts` is generated from [api/openapi.json](../api/openapi.json). Never edit it by hand. After an API change:

```sh
(cd ../api && npm run openapi)
npm run generate:api
```

CI fails when either file is stale.

## Screens

| Route | Screen |
| --- | --- |
| `/` | Home: create a session or join by code |
| `/create` | Session settings: name, region, services, Kids Mode, Shuffle |
| `/ABCD` | Join form for newcomers. For members, the session itself: lobby, voting, match, out of movies |

Member tokens are stored per session code in `localStorage`, so a refresh rejoins the session. Live updates come from the API's event stream; every event triggers a refresh.

## Translations

App labels live in `src/i18n/locales/`. `en.json` is the source of truth and holds every key. To add a language, add a file named by its code (`de.json`, or `pt-BR.json` for a regional variant) with any subset of the keys. Missing keys fall back along the chain from `GET /catalog/languages` (for example `pt-BR` → `pt` → English). The language picker offers every TMDB language; the chosen language also sets the movie language through the API.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_APP_NAME` | `Pick a Flick` | Product name in the page and the install manifest |
| `VITE_API_BASE_URL` | `/api` | Where the browser reaches the API |
| `API_URL` | `http://localhost:3000` | The API the dev server proxies to |

## Scripts

`npm run typecheck`, `npm test` (vitest with jsdom) and `npm run build` are what CI runs.
