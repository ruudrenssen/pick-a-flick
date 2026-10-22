import { Redis } from 'ioredis';
import { buildApp } from './app.js';
import { EventBus } from './events/bus.js';
import { SessionStore } from './store/sessionStore.js';
import { TmdbClient } from './tmdb/client.js';

const token = process.env.TMDB_TOKEN;
if (!token) {
  console.error('TMDB_TOKEN is not set. Use the "API Read Access Token" from https://www.themoviedb.org/settings/api');
  process.exit(1);
}

const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
const app = await buildApp(
  {
    store: new SessionStore(redis),
    movies: new TmdbClient(token),
    bus: new EventBus(redis, redis.duplicate()),
  },
  { logger: true },
);

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
app.log.info(`Swagger UI on http://localhost:${port}/docs`);
