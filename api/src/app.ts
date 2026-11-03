import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import Fastify from 'fastify';
import { DomainError } from './domain/errors.js';
import { catalogRoutes } from './routes/catalog.js';
import { imageRoutes } from './routes/images.js';
import { sessionRoutes } from './routes/sessions.js';
import { SessionService, type Deps } from './service.js';
import { VERSION } from './version.js';

export async function buildApp(deps: Deps, options: { logger?: boolean } = {}) {
  const app = Fastify({ logger: options.logger ?? false }).withTypeProvider<TypeBoxTypeProvider>();

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Pick a Flick API',
        version: VERSION,
        description:
          'Create a Session, share its code, and vote until everyone approves the same movie. ' +
          'Create or join a Session, copy the `token` from the response, and paste it into **Authorize**.',
      },
      components: {
        securitySchemes: { bearer: { type: 'http', scheme: 'bearer', description: 'Member token' } },
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.setErrorHandler((error, _req, reply) => {
    if (error instanceof DomainError) {
      return reply.code(error.statusCode).send({ error: error.code, message: error.message });
    }
    const err = error as { validation?: unknown; message: string; statusCode?: number };
    if (err.validation) {
      return reply.code(400).send({ error: 'bad_request', message: err.message });
    }
    reply.log.error(error);
    return reply
      .code(err.statusCode && err.statusCode < 500 ? err.statusCode : 500)
      .send({ error: 'internal', message: 'Something went wrong' });
  });

  app.get('/health', { schema: { hide: true } }, async () => ({ ok: true, version: VERSION }));
  await app.register(catalogRoutes(deps.movies));
  await app.register(imageRoutes(deps.fetchImage));
  await app.register(sessionRoutes(new SessionService(deps)));
  return app;
}
