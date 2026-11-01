import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { LOGO_BASE } from '../tmdb/client.js';

// TMDB's image server doesn't reliably send Access-Control-Allow-Origin, so a
// browser can't read a logo's pixels from it. Clients load logos through here
// instead: same origin behind the /api proxy, and CORS-readable otherwise.
const CACHE_SECONDS = 7 * 24 * 60 * 60;

export const imageRoutes =
  (fetchImage: typeof fetch = fetch): FastifyPluginAsyncTypebox =>
  async (app) => {
    app.get(
      '/images/logos/:file',
      {
        schema: {
          tags: ['Images'],
          summary: 'A movie logo, readable by a canvas',
          operationId: 'getLogo',
          description:
            'The logo from a Movie\'s `logoUrl`, by its file name. Use it to read the logo\'s colours: TMDB\'s own image server does not allow cross-origin reads.',
          params: Type.Object({ file: Type.String({ pattern: '^[A-Za-z0-9_-]+\\.(png|svg|jpg|webp)$', examples: ['qGDzHi6wnMNwXz5Hj0EeQjTYxOl.png'] }) }),
        },
      },
      async (req, reply) => {
        const response = await fetchImage(`${LOGO_BASE}/${req.params.file}`);
        if (!response.ok) return reply.code(response.status === 404 ? 404 : 502).send({ error: 'image_unavailable', message: 'Logo not available' });
        return reply
          .header('Content-Type', response.headers.get('Content-Type') ?? 'application/octet-stream')
          .header('Cache-Control', `public, max-age=${CACHE_SECONDS}, immutable`)
          .header('Access-Control-Allow-Origin', '*')
          .send(Buffer.from(await response.arrayBuffer()));
      },
    );
  };
