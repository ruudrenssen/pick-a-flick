# API source

The Fastify server behind every Pick a Flick client.

- `server.ts`: the entry point. Connects Redis, TMDB, the store and the event bus, then starts listening.
- `app.ts`: builds the Fastify app (Swagger at `/docs`, error handling, routes) from its dependencies, so tests and `scripts/export-openapi.ts` can build it with fakes.
- `service.ts`: `SessionService`, which loads a Session, applies a rule from `domain/`, saves it and publishes the events. It also shapes what a Member sees (`SessionView`, `TurnView`). Before handing out movies it checks where the next few stream (one per Member plus a buffer, again with every vote) and drops the ones on none of the Session's services.

| Folder | What it holds |
| --- | --- |
| [domain/](domain/) | The Session rules, free of I/O |
| [events/](events/) | Live Session events over Redis pub/sub |
| [i18n/](i18n/) | Language codes and their fallback chain |
| [routes/](routes/) | HTTP endpoints and their schemas |
| [store/](store/) | Sessions in Redis |
| [tmdb/](tmdb/) | Everything fetched from TMDB |
