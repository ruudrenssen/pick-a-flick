import { connect } from 'node:net';
import { REDIS_URL } from './env.ts';

/**
 * Empties the end-to-end Redis database, so movie details cached by an earlier
 * run never hide a change to the fake TMDB. Speaks Redis's protocol directly
 * to need no client library.
 */
export default async function globalSetup(): Promise<void> {
  const url = new URL(REDIS_URL);
  const db = url.pathname.slice(1) || '0';
  await new Promise<void>((resolve, reject) => {
    const socket = connect(Number(url.port || 6379), url.hostname);
    let replies = '';
    socket.on('connect', () => socket.write(`SELECT ${db}\r\nFLUSHDB\r\n`));
    socket.on('data', (data) => {
      replies += data.toString();
      if (replies.startsWith('-')) reject(new Error(`Redis: ${replies.trim()}`));
      else if (replies.split('\r\n').filter(Boolean).length === 2) {
        socket.end();
        resolve();
      }
    });
    socket.on('error', (error) => reject(new Error(`Redis is not reachable at ${REDIS_URL}: ${error.message}`)));
  });
}
