import createClient, { type Middleware } from 'openapi-fetch';
import { API_BASE_URL } from '../config';
import type { paths } from './schema';

let memberToken: string | null = null;

/** The token from creating or joining a Session; sent on every later call. */
export function setMemberToken(token: string | null): void {
  memberToken = token;
}

const auth: Middleware = {
  onRequest({ request }) {
    if (memberToken) request.headers.set('Authorization', `Bearer ${memberToken}`);
    return request;
  },
};

// Absolute, because Request() rejects relative URLs outside a page.
const baseUrl = new URL(API_BASE_URL, globalThis.location?.origin).href.replace(/\/$/, '');

/** The Server-Sent Events stream; EventSource can't use the typed client. */
export const API_EVENTS_URL = (code: string) => `${baseUrl}/sessions/${encodeURIComponent(code)}/events`;

/**
 * A logo's URL through the API, whose copy a canvas may read: TMDB's image
 * server doesn't reliably allow cross-origin reads.
 */
export const readableLogoUrl = (logoUrl: string) => `${baseUrl}/images/logos/${logoUrl.split('/').pop()}`;

/** Typed client generated from api/openapi.json (`npm run generate:api`). */
export const api = createClient<paths>({
  baseUrl,
  // Looked up per call, so tests can stub it.
  fetch: (request) => globalThis.fetch(request),
});
api.use(auth);

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Returns the data of an openapi-fetch result, or throws its error as an ApiError. */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call;
  if (error !== undefined || !response.ok) {
    const message = (error as { message?: string } | undefined)?.message ?? response.statusText;
    throw new ApiError(response.status, message);
  }
  return data as T;
}

type Ok<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: { 200: { content: { 'application/json': infer T } } };
}
  ? T
  : never;

export type SessionView = Ok<'/sessions/{code}', 'get'>;
export type Turn = Ok<'/sessions/{code}/current', 'get'>;
export type Movie = NonNullable<Turn['movie']>;
export type Closest = Ok<'/sessions/{code}/closest', 'get'>;
export type Member = NonNullable<SessionView['members']>[number];
export type Region = Ok<'/catalog/regions', 'get'>[number];
export type Provider = Ok<'/catalog/providers', 'get'>[number];
export type Language = Ok<'/catalog/languages', 'get'>[number];
