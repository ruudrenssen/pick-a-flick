# Routes

The HTTP layer. Each file is a Fastify plugin; its TypeBox schemas validate requests and become the Swagger page at `/docs` and `api/openapi.json`.

- `sessions.ts`: `/sessions/…`, the Session lifecycle: create, read, join, leave, change language, start, the current turn, votes, load more, the Closest Result, and the event stream. A Member proves who they are with their token.
- `catalog.ts`: `/catalog/…`, the choices for Session Settings (regions, streaming providers, Kids Mode ratings) and the languages with their fallback chains.
- `images.ts`: `/images/logos/{file}`, a proxy for TMDB movie logos, so the web app can read their colours on a canvas.
- `schemas.ts`: the shared schemas (Session Code, nickname, Settings, Movie, Session view, errors).
