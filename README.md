# Pick a Flick
A fast way to pick a movie together. One person creates a session, shares the link, and everyone votes on movies. As soon as everybody approves the same movie, that's the match.

## The session

### Creating a session
The following things need to be configured to create a session:
- region [TMDB](https://developer.themoviedb.org/reference/watch-providers-available-regions)
- streaming services [TMDB](https://developer.themoviedb.org/reference/watch-providers-movie-list)
- are there children watching [TMDB](https://developer.themoviedb.org/reference/certification-movie-list)
Once the session is created the first 250 movies are preloaded [TMDB](https://developer.themoviedb.org/reference/discover-movie). Make sure to only load movies from the selected region, services and certifications.

### Wait for everyone to join
The creator of the session can now invite others by sharing the link of the session or by sharing the 4 letter code on his screen. Once everyone joined the organizer starts the session.

### Vote on movies
The goal is to get a unanimous match as quickly as possible. Therefor everyone votes on a different movie from the list.
- If a user declines the movie, it is removed from the list so other user won't be bothered with it. 
- If a user approves a movie, that movie will be the next suggestion for another member of the session.

If there are no more movies left before a match was established, the organizer can choose to load the next 250 movies or see the closest result.

## Resources
movie data from [TMDB](https://www.themoviedb.org) and Redis for sessions

# What to build?
1. API (manage sessions)
2. PWA
3. iOs app
4. Android app
# Contributing
- [api/README.md](api/README.md): running and testing the API
- [web/README.md](web/README.md): running the web app and regenerating its API client
- [e2e/README.md](e2e/README.md): running the end-to-end tests
- [docs/branching-and-releases.md](docs/branching-and-releases.md): branches, merging, releases and hotfixes
- [docs/deploying.md](docs/deploying.md): deploying to staging and production with Coolify
- [CONTEXT.md](CONTEXT.md): the domain glossary

## What's where
Every folder has a README.md saying what it holds.

| Folder | What it holds |
| --- | --- |
| [api/](api/) | The session API: TypeScript, Fastify, Redis and TMDB |
| [web/](web/) | The progressive web app: SolidJS and Vite |
| [locales/](locales/) | UI labels per language, shared by the web and iOS apps |
| [e2e/](e2e/) | End-to-end tests: Playwright against the real API, with TMDB faked |
| [ios/](ios/) | The native iPhone app: Swift and SwiftUI |
| [scripts/](scripts/) | Repo-wide scripts, such as the iOS String Catalog generator |
| [docs/](docs/) | Project docs, such as deploying, branching and releases |
| [.github/workflows/](.github/workflows/) | CI for the API, the web app, the end-to-end tests and the iPhone app |

At the root: `docker-compose.yml` runs Redis and the API locally, `docker-compose.coolify.yml` is what Coolify deploys (see [docs/deploying.md](docs/deploying.md)), `.env.example` shows the `TMDB_TOKEN` it needs, and [CONTEXT.md](CONTEXT.md) is the glossary every README uses. The original artwork lives in `artwork/`, which is gitignored; optimised copies are in `web/src/assets/art/`.
