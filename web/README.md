# Pick a Flick web app

The progressive web app for Pick a Flick, built with SolidJS and Vite. Styling is one global stylesheet over semantic HTML:

- `src/styles/tokens.css` holds the design tokens: an exponential size scale (`--size-s5` … `--size-base` … `--size-l5`), nested radii (a parent's radius is its child's radius plus the padding between them), colours, shadows and one theme per screen.
- `src/styles/global.css` styles the elements directly. The only class is `.primary`, for a main action that isn't a form's submit button.
- Each page picks its theme with `useTheme` from `src/theme.ts`, which sets `data-theme` on `<body>`.
- `src/styles/art.css` gives each theme its poster artwork from `src/assets/art/`: 450 px and 900 px wide, in AVIF and WebP. They are made from the originals in the repo-root `artwork/` folder, which is not committed.
- Title lettering lives in `src/assets/titles/` and is shown by the `Title` component. Most lettering is drawn in English, so other languages get the translated text (the app logo, marked `anyLanguage`, shows everywhere), and the heading's accessible name is always the translated text.
- The font is IBM Plex Sans, self-hosted from `src/assets/fonts` (loaded by `src/styles/fonts.css`). It's split per script, and the service worker keeps the files a device has used.
- The favicon and app icons are in `public/`, served from the site root (see [public/](public/)).

Each folder has its own README, starting at [src/](src/) and [test/](test/).

## Run it

Start the API first (see [api/README.md](../api/README.md)), then:

```sh
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api/*` to the API on port 3000 (set `API_URL` to change that). In production, nginx does the same: `Dockerfile` builds the app into an nginx image, and `nginx.conf` serves it and forwards `/api/*` to the API (see [docs/deploying.md](../docs/deploying.md)).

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

App labels live in [`locales/`](../locales/) at the repo root, shared with the iOS app. `en.json` is the source of truth and holds every key. To add a language, add a file named by its code (`de.json`, or `pt-BR.json` for a regional variant) with any subset of the keys. Missing keys fall back along the chain from `GET /catalog/languages` (for example `pt-BR` → `pt` → English). The language picker offers only the languages that have labels in `locales/`; the chosen language also sets the movie language through the API.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_APP_NAME` | `Pick a Flick` | Product name in the page and the install manifest |
| `VITE_API_BASE_URL` | `/api` | Where the browser reaches the API |
| `API_URL` | `http://localhost:3000` | The API the dev server proxies to |

## Scripts

`npm run typecheck`, `npm test` (vitest with jsdom) and `npm run build` are what CI runs. The end-to-end tests, in real browsers against the real API, are in [e2e/](../e2e/).
