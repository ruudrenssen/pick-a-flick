import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { imageRoutes } from '../src/routes/images.js';

async function appWith(fetchImage: typeof fetch) {
  const app = Fastify();
  await app.register(imageRoutes(fetchImage));
  return app;
}

describe('logo proxy', () => {
  it('serves a TMDB logo that any origin may read', async () => {
    const fetchImage = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'image/png' } }));
    const app = await appWith(fetchImage as unknown as typeof fetch);

    const res = await app.inject({ url: '/images/logos/abc123.png', headers: { origin: 'http://localhost:5173' } });

    expect(fetchImage).toHaveBeenCalledWith('https://image.tmdb.org/t/p/w500/abc123.png');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.rawPayload).toEqual(Buffer.from([1, 2, 3]));
  });

  it('only fetches logo file names', async () => {
    const fetchImage = vi.fn();
    const app = await appWith(fetchImage as unknown as typeof fetch);

    expect((await app.inject('/images/logos/..%2Fsecret.png')).statusCode).toBe(400);
    expect((await app.inject('/images/logos/abc.html')).statusCode).toBe(400);
    expect(fetchImage).not.toHaveBeenCalled();
  });

  it('passes on a missing logo as 404', async () => {
    const app = await appWith((async () => new Response(null, { status: 404 })) as typeof fetch);
    expect((await app.inject('/images/logos/gone.png')).statusCode).toBe(404);
  });

  it('answers 502 when TMDB fails to serve the logo', async () => {
    const app = await appWith((async () => new Response(null, { status: 500 })) as typeof fetch);
    const res = await app.inject('/images/logos/broken.png');
    expect(res.statusCode).toBe(502);
    expect(res.json()).toEqual({ error: 'image_unavailable', message: 'Logo not available' });
  });

  it('falls back to a generic content type and caches for a week', async () => {
    const app = await appWith((async () => new Response(new Uint8Array([1]))) as typeof fetch);
    const res = await app.inject('/images/logos/abc.webp');
    expect(res.headers['content-type']).toBe('application/octet-stream');
    expect(res.headers['cache-control']).toBe('public, max-age=604800, immutable');
  });
});
