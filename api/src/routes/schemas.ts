import { Type } from 'typebox';
import { LANGUAGE_PATTERN } from '../i18n/language.js';

export const Code = Type.String({
  pattern: '^[A-Za-z]{4}$',
  description: 'The 4-letter Session Code (not case sensitive)',
  examples: ['KXBT'],
});

export const Nickname = Type.String({ minLength: 1, maxLength: 24, examples: ['Batman', 'Ellen Ripley'] });

export const Language = Type.String({
  pattern: LANGUAGE_PATTERN,
  description:
    'Language for movie titles and overviews, as ISO 639-1 with an optional region. Missing translations fall back to the base language, then English.',
  examples: ['nl-NL'],
});

export const Settings = Type.Object(
  {
    region: Type.String({
      pattern: '^[A-Z]{2}$',
      description: 'ISO 3166-1 country code, see GET /catalog/regions',
      examples: ['NL'],
    }),
    providers: Type.Array(Type.Integer(), {
      minItems: 1,
      description: 'TMDB watch provider ids, see GET /catalog/providers. A movie qualifies if it is on any of them.',
      examples: [[8, 337]],
    }),
    kidsMode: Type.Boolean({ default: false, description: 'Only movies suitable for children' }),
    shuffle: Type.Boolean({ default: false, description: 'Random order instead of most popular first' }),
  },
  { additionalProperties: false },
);

const Credits = Type.Object(
  {
    directors: Type.Array(Type.String()),
    writers: Type.Array(Type.String(), { description: 'Screenplay, Novel and Writer credits' }),
    music: Type.Array(Type.String(), { description: 'Composers' }),
    cast: Type.Array(
      Type.Object({
        name: Type.String(),
        character: Type.String({ description: 'The role; empty when TMDB has none' }),
        profileUrl: Type.Union([Type.String(), Type.Null()]),
      }),
      { description: 'The top billed actors, in billing order' },
    ),
  },
  { description: 'Cast and crew. All lists are empty when TMDB could not be reached.' },
);

export const Movie = Type.Object({
  id: Type.Integer(),
  title: Type.String(),
  overview: Type.String(),
  releaseDate: Type.Union([Type.String(), Type.Null()]),
  posterUrl: Type.Union([Type.String(), Type.Null()], {
    description: "The best scored poster without text, else one in your language, else any. Vote and Match use it as artwork.",
  }),
  voteAverage: Type.Number(),
  logoUrl: Type.Union([Type.String(), Type.Null()], {
    description: "The best scored logo in your language, else in English, else one without text. Vote and Match take their colours from it.",
  }),
  credits: Credits,
  genres: Type.Array(Type.String(), { description: 'Genre names in your language. Empty when TMDB could not be reached.' }),
  originCountries: Type.Array(Type.String(), {
    description: 'ISO 3166-1 codes of the countries the movie comes from, for the client to name in your language',
    examples: [['US', 'GB']],
  }),
  originalLanguage: Type.Union([Type.String(), Type.Null()], {
    description: 'ISO 639-1 code of the language the movie was made in, for the client to name in your language',
    examples: ['en'],
  }),
  certification: Type.Union([Type.String(), Type.Null()], {
    description: "The movie's age certification in the Session's region, as TMDB writes it. Null when TMDB has none for that region.",
    examples: ['12'],
  }),
  services: Type.Array(
    Type.Object({
      id: Type.Integer({ description: 'TMDB watch provider id' }),
      name: Type.String(),
      logoUrl: Type.Union([Type.String(), Type.Null()]),
    }),
    {
      description:
        "The Session's streaming services (Settings.providers) this movie streams on by subscription in the Session's region, in TMDB's display order. Empty when TMDB could not be reached.",
    },
  ),
});

const MemberView = Type.Object({
  id: Type.String(),
  nickname: Type.String(),
  language: Type.String(),
  isHost: Type.Boolean(),
});

/** The most movies one device can ask to keep out of a Session. */
export const MAX_EXCLUDED = 2000;

export const Excluded = Type.Array(Type.Integer({ minimum: 1 }), {
  maxItems: MAX_EXCLUDED,
  description:
    "TMDB ids this device's user declined or matched before. Kept out of the Movie Pool for everyone; never shown to anybody.",
});

export const SessionView = Type.Object({
  code: Type.String(),
  status: Type.Union([Type.Literal('lobby'), Type.Literal('voting'), Type.Literal('exhausted'), Type.Literal('matched')], {
    description:
      'lobby: waiting for the Host to start. voting: in progress. exhausted: no movies left without a Match. matched: done.',
  }),
  settings: Settings,
  you: MemberView,
  members: Type.Array(MemberView),
  moviesLeft: Type.Integer({ description: 'Movies still open for voting' }),
  poolSize: Type.Integer({ description: 'Movies in the Movie Pool so far, voted on or not, for progress' }),
  canLoadMore: Type.Boolean({ description: 'Whether the Host can load the next 250 movies' }),
  match: Type.Union([Movie, Type.Null()]),
});

export const Joined = Type.Object({
  token: Type.String({ description: 'Send as `Authorization: Bearer <token>` on every other call' }),
  session: SessionView,
});

export const Turn = Type.Object({
  status: Type.Union([Type.Literal('movie'), Type.Literal('waiting'), Type.Literal('exhausted'), Type.Literal('matched')], {
    description:
      'movie: vote on `movie`. waiting: the others are still voting on what is left, try again after the next event. exhausted / matched: voting is over.',
  }),
  movie: Type.Union([Movie, Type.Null()]),
});

export const VoteBody = Type.Object(
  {
    movieId: Type.Integer({ description: 'Must be your current movie' }),
    vote: Type.Union([Type.Literal('approve'), Type.Literal('decline')]),
  },
  { additionalProperties: false },
);

export const Closest = Type.Object({
  movie: Type.Union([Movie, Type.Null()]),
  approvals: Type.Integer(),
  members: Type.Integer(),
});

export const ErrorBody = Type.Object({
  error: Type.String(),
  message: Type.String(),
});

export const errors = (...codes: number[]) =>
  Object.fromEntries(codes.map((code) => [code, ErrorBody]));
