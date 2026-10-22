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

/** Typed client generated from api/openapi.json (`npm run generate:api`). */
export const api = createClient<paths>({
  // Absolute, because Request() rejects relative URLs outside a page.
  baseUrl: new URL(API_BASE_URL, globalThis.location?.origin).href.replace(/\/$/, ''),
  // Looked up per call, so tests can stub it.
  fetch: (request) => globalThis.fetch(request),
});
api.use(auth);
