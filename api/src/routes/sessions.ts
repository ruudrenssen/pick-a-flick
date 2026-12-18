import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { DomainError } from '../domain/errors.js';
import type { SessionService } from '../service.js';
import { Closest, Code, errors, Excluded, Joined, Language, Nickname, SessionView, Settings, Turn, VoteBody } from './schemas.js';

const auth = [{ bearer: [] }];
const tags = ['Sessions'];
const Params = Type.Object({ code: Code });

function tokenOf(authorization: string | undefined, query?: string): string {
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1] ?? query;
  if (!token) throw new DomainError('unauthorized', 'Missing member token');
  return token;
}

export const sessionRoutes =
  (service: SessionService): FastifyPluginAsyncTypebox =>
  async (app) => {
    app.post(
      '/sessions',
      {
        schema: {
          tags,
          summary: 'Create a Session',
          operationId: 'createSession',
          description: 'Creates a Session with you as Host and preloads the first 250 movies from TMDB.',
          body: Type.Object(
            { nickname: Nickname, language: Type.Optional(Language), settings: Settings, excluded: Type.Optional(Excluded) },
            { additionalProperties: false },
          ),
          response: { 201: Joined, ...errors(400, 422, 502) },
        },
      },
      async (req, reply) => {
        reply.code(201);
        return service.create(req.body.nickname, req.body.settings, req.body.language, req.body.excluded);
      },
    );

    app.get(
      '/sessions/:code',
      {
        schema: {
          tags,
          summary: 'Get the Session',
          operationId: 'getSession',
          security: auth,
          params: Params,
          response: { 200: SessionView, ...errors(401, 404) },
        },
      },
      async (req) => service.get(req.params.code, tokenOf(req.headers.authorization)),
    );

    app.post(
      '/sessions/:code/members',
      {
        schema: {
          tags,
          summary: 'Join a Session',
          operationId: 'joinSession',
          description: 'Only possible while the Session is in the lobby.',
          params: Params,
          body: Type.Object(
            { nickname: Nickname, language: Type.Optional(Language), excluded: Type.Optional(Excluded) },
            { additionalProperties: false },
          ),
          response: { 201: Joined, ...errors(404, 409) },
        },
      },
      async (req, reply) => {
        reply.code(201);
        return service.join(req.params.code, req.body.nickname, req.body.language, req.body.excluded);
      },
    );

    app.patch(
      '/sessions/:code/members/me',
      {
        schema: {
          tags,
          summary: 'Change your language',
          operationId: 'setLanguage',
          description: 'Movie titles and overviews in your next responses use this language.',
          security: auth,
          params: Params,
          body: Type.Object({ language: Language }, { additionalProperties: false }),
          response: { 200: SessionView, ...errors(401, 404) },
        },
      },
      async (req) => service.setLanguage(req.params.code, tokenOf(req.headers.authorization), req.body.language),
    );

    app.delete(
      '/sessions/:code/members/me',
      {
        schema: {
          tags,
          summary: 'Leave the Session',
          operationId: 'leaveSession',
          description:
            'If you were Host, the longest-present Member takes over. The Session is deleted when the last Member leaves.',
          security: auth,
          params: Params,
          response: { 204: Type.Null(), ...errors(401, 404) },
        },
      },
      async (req, reply) => {
        await service.leave(req.params.code, tokenOf(req.headers.authorization));
        reply.code(204);
        return null;
      },
    );

    app.post(
      '/sessions/:code/start',
      {
        schema: {
          tags,
          summary: 'Start voting (Host only)',
          operationId: 'startSession',
          description: 'Locks the Session: nobody can join after this.',
          security: auth,
          params: Params,
          response: { 200: SessionView, ...errors(401, 403, 404, 409) },
        },
      },
      async (req) => service.start(req.params.code, tokenOf(req.headers.authorization)),
    );

    app.get(
      '/sessions/:code/current',
      {
        schema: {
          tags,
          summary: 'Get the movie to vote on',
          operationId: 'getCurrentMovie',
          description: 'Returns the same movie until you vote on it.',
          security: auth,
          params: Params,
          response: { 200: Turn, ...errors(401, 404, 409) },
        },
      },
      async (req) => service.current(req.params.code, tokenOf(req.headers.authorization)),
    );

    app.post(
      '/sessions/:code/votes',
      {
        schema: {
          tags,
          summary: 'Vote on your current movie',
          operationId: 'vote',
          description:
            'Decline removes the movie for everyone. Approve passes it on to the next Member. Returns your next turn.',
          security: auth,
          params: Params,
          body: VoteBody,
          response: { 200: Turn, ...errors(401, 404, 409) },
        },
      },
      async (req) =>
        service.vote(req.params.code, tokenOf(req.headers.authorization), req.body.movieId, req.body.vote),
    );

    app.post(
      '/sessions/:code/load-more',
      {
        schema: {
          tags,
          summary: 'Load the next 250 movies (Host only)',
          operationId: 'loadMore',
          description: 'Only when the Movie Pool ran out without a Match.',
          security: auth,
          params: Params,
          response: { 200: SessionView, ...errors(401, 403, 404, 409, 422, 502) },
        },
      },
      async (req) => service.loadMore(req.params.code, tokenOf(req.headers.authorization)),
    );

    app.get(
      '/sessions/:code/closest',
      {
        schema: {
          tags,
          summary: 'Get the Closest Result',
          operationId: 'getClosest',
          description: 'The movie with the most Approves so far, declined ones included.',
          security: auth,
          params: Params,
          response: { 200: Closest, ...errors(401, 404, 409) },
        },
      },
      async (req) => service.closest(req.params.code, tokenOf(req.headers.authorization)),
    );

    app.get(
      '/sessions/:code/events',
      {
        schema: {
          tags,
          summary: 'Live event stream (Server-Sent Events)',
          operationId: 'streamEvents',
          description:
            'Streams `member_joined`, `member_left`, `host_changed`, `session_started`, `pool_changed`, `movies_loaded`, `exhausted` and `match`. Browsers cannot set headers on EventSource, so the token may also be passed as `?token=`. Swagger UI cannot show a stream; open it in a new tab or use `curl -N`.',
          security: auth,
          params: Params,
          querystring: Type.Object({ token: Type.Optional(Type.String()) }),
        },
      },
      async (req, reply) => {
        const token = tokenOf(req.headers.authorization, req.query.token);
        const send = (event: string, data: unknown) =>
          reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        const unsubscribe = await service.subscribe(req.params.code, token, (event) => send(event.type, event));

        reply.hijack();
        reply.raw.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        send('ready', { code: req.params.code.toUpperCase() });
        const heartbeat = setInterval(() => reply.raw.write(': ping\n\n'), 25_000);
        req.raw.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
      },
    );
  };
