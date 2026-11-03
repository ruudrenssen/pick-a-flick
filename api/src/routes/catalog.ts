import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import type { MovieSource } from '../tmdb/client.js';
import { fallbackChain } from '../i18n/language.js';
import { KidsRatings } from '../tmdb/kids.js';

const tags = ['Catalog'];

/** Lookups a client needs to fill in the Session Settings. */
export const catalogRoutes =
  (movies: MovieSource): FastifyPluginAsyncTypebox =>
  async (app) => {
    const kids = new KidsRatings(movies);

    app.get(
      '/catalog/regions',
      {
        schema: {
          tags,
          summary: 'Regions with streaming data',
          operationId: 'listRegions',
          response: {
            200: Type.Array(
              Type.Object({ code: Type.String(), name: Type.String(), kidsMode: Type.Boolean() }),
            ),
          },
        },
      },
      async () => {
        const supported = await kids.supported();
        return (await movies.regions()).map((r) => ({ ...r, kidsMode: supported.has(r.code) }));
      },
    );

    app.get(
      '/catalog/kids-ratings',
      {
        schema: {
          tags,
          summary: 'Kids Mode rating cap per country',
          operationId: 'listKidsRatings',
          description:
            'The highest certification Kids Mode allows in each country, with TMDB\'s description of it. `maxCertification` is null where Kids Mode is unavailable.',
          response: {
            200: Type.Array(
              Type.Object({
                region: Type.String(),
                maxCertification: Type.Union([Type.String(), Type.Null()]),
                meaning: Type.Union([Type.String(), Type.Null()]),
                options: Type.Array(Type.String()),
              }),
            ),
          },
        },
      },
      async () => kids.all(),
    );

    app.get(
      '/catalog/languages',
      {
        schema: {
          tags,
          summary: 'Languages for movies and app labels',
          operationId: 'listLanguages',
          description:
            "Every TMDB language plus its regional variants, sorted by English name. `fallbacks` is the order to try when a text is missing in `code`: the base language, a closely related language where there is one, then English. Clients use the same chain for their own labels.",
          response: {
            200: Type.Array(
              Type.Object({
                code: Type.String({ examples: ['pt-BR'] }),
                englishName: Type.String({ examples: ['Portuguese'] }),
                nativeName: Type.String({ examples: ['Português'] }),
                fallbacks: Type.Array(Type.String(), { examples: [['pt', 'en-US']] }),
              }),
            ),
          },
        },
      },
      async () =>
        (await movies.languages())
          .map((l) => ({ ...l, fallbacks: fallbackChain(l.code).slice(1) }))
          .sort((a, b) => a.englishName.localeCompare(b.englishName) || a.code.localeCompare(b.code)),
    );

    app.get(
      '/catalog/providers',
      {
        schema: {
          tags,
          summary: 'Streaming services in a region',
          description: 'Only services that stream movies by subscription (flat rate) there; rent and buy stores are left out.',
          operationId: 'listProviders',
          querystring: Type.Object({ region: Type.String({ pattern: '^[A-Z]{2}$', examples: ['NL'] }) }),
          response: {
            200: Type.Array(
              Type.Object({
                id: Type.Integer(),
                name: Type.String(),
                logoUrl: Type.Union([Type.String(), Type.Null()]),
              }),
            ),
          },
        },
      },
      async (req) => movies.providers(req.query.region),
    );
  };
