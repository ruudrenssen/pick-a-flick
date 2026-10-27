/**
 * A Redis URL for one test file's own database, so files running in parallel
 * never flush each other's data. REDIS_URL picks the server, default localhost.
 */
export function redisUrl(db: number): string {
  const url = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
  url.pathname = `/${db}`;
  return url.href;
}
