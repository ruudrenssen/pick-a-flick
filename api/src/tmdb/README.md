# TMDB

Everything the API fetches from [TMDB](https://developer.themoviedb.org).

- `client.ts`: `TmdbClient`, the `MovieSource` the rest of the API depends on. It loads the Movie Pool from discover in batches of 250 (popularity order, filtered by the Session Settings). Discover's own provider filter lets through movies that are not on the chosen services by subscription in the region, so every movie is checked against its own watch providers and kept only when it streams on one of them; the services it passed with travel with the Movie and are what the Match shows, fetches details with images and credits, and turns them into the shapes clients get (`toCredits`, `toFacts`). Tests swap in a fake `MovieSource`.
- `localizer.ts`: `MovieLocalizer` shows a movie in a Member's language. The Movie Pool is stored in English; titles, overviews, logos, credits, facts and streaming services are fetched per language on first use, cached in Redis for 7 days, and fall back per field along the language's chain. The certification and the streaming services are the ones for the Session's region; the services are narrowed to the Session Settings' providers.
- `kids.ts`: the highest certification allowed in Kids Mode per country (about age 12), checked against TMDB's live certification list.
