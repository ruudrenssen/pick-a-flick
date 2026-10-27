# Pick a Flick API

The session API for Pick a Flick. The rules and vocabulary are in [CONTEXT.md](../CONTEXT.md).

## Run it

You need Node 22+, Docker, and a TMDB "API Read Access Token" from https://www.themoviedb.org/settings/api.

```sh
cp .env.example .env        # paste your TMDB token into .env
docker compose up -d redis  # from the repo root
npm install
npm run dev
```

Open http://localhost:3000/docs for Swagger UI.

To run Redis and the API in Docker together instead: put `TMDB_TOKEN=...` in a `.env` at the repo root and run `docker compose up --build`.

## Try a session in Swagger

1. `GET /catalog/providers?region=NL` and pick some provider ids.
2. `POST /sessions` with your nickname, an optional `language` (for example `nl-NL`, defaults to `en-US`) and settings. Copy `token` and `session.code`.
3. Click **Authorize** and paste the token.
4. In a second browser window (or a private one), `POST /sessions/{code}/members` as another person and keep that token.
5. As Host, `POST /sessions/{code}/start`.
6. Each person: `GET /sessions/{code}/current`, then `POST /sessions/{code}/votes` with `{ "movieId": …, "vote": "approve" | "decline" }`.

Live events: `curl -N "http://localhost:3000/sessions/{code}/events?token=…"`.

## How it works

- `src/domain/session.ts`: all Session rules as plain functions on a state object. Most tests live here.
- `src/store/sessionStore.ts`: one JSON document per Session in Redis, 12-hour TTL, optimistic locking with WATCH/MULTI.
- `src/tmdb/client.ts`: TMDB discover (popularity order, 250 per batch) and the catalog lookups. `kids.ts` holds the Kids Mode rating cap per country, checked against TMDB's live certification list (see `GET /catalog/kids-ratings`).
- `src/tmdb/localizer.ts`: shows movies in each Member's language. The Movie Pool is stored in English; translations come from TMDB on first use, are cached in Redis for 7 days, and fall back `pt-BR` → `pt` → English per field (`src/i18n/language.ts`).
- `src/events/bus.ts`: Redis pub/sub feeding the Server-Sent Events endpoint.
- `src/service.ts`: connects the pieces. `src/routes/`: the HTTP layer and the schemas Swagger is built from.

Each folder has its own README: [src/](src/), [test/](test/), and [scripts/](scripts/), which writes `openapi.json`, the contract the clients are generated from.

## Packages

| Package | Why |
| --- | --- |
| `fastify` | Fast, small HTTP framework with schema validation built in |
| `@fastify/swagger`, `@fastify/swagger-ui` | The OpenAPI document and the `/docs` page, generated from the route schemas |
| `typebox`, `@fastify/type-provider-typebox` | One schema gives runtime validation, Swagger docs and TypeScript types |
| `ioredis` | Redis client with transactions and pub/sub |
| `vitest`, `tsx`, `typescript` | Tests, dev server with reload, and the compiler |

TMDB is called with Node's built-in `fetch`, so it needs no extra package.

## Tests

```sh
docker compose up -d redis
npm test
```

The API tests use Redis database 15 and flush it. Point `REDIS_URL` elsewhere to change that.
