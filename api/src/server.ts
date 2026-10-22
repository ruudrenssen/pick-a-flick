import { Redis } from 'ioredis';
import { buildApp } from './app.js';
import { EventBus } from './events/bus.js';
import { SessionStore } from './store/sessionStore.js';
import { TmdbClient } from './tmdb/client.js';
import { MovieLocalizer } from './tmdb/localizer.js';

const token = process.env.TMDB_TOKEN;
if (!token) {
  console.error('TMDB_TOKEN is not set. Use the "API Read Access Token" from https://www.themoviedb.org/settings/api');
  process.exit(1);
}

const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
// TMDB_BASE_URL points at a stand-in TMDB for end-to-end runs.
const movies = new TmdbClient(token, process.env.TMDB_BASE_URL);
const app = await buildApp(
  {
    store: new SessionStore(redis),
    movies,
    bus: new EventBus(redis, redis.duplicate()),
    localizer: new MovieLocalizer(movies, redis),
  },
  { logger: true },
);

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
app.log.info(`Swagger UI on http://localhost:${port}/docs`);
