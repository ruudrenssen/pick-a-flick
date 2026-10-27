/** The Redis database the end-to-end API uses; the API's own tests use 13 to 15. */
export const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379/12';
