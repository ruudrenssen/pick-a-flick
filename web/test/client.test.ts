import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, API_EVENTS_URL, ApiError, readableLogoUrl, setMemberToken, unwrap } from '../src/api/client';

describe('api client', () => {
  afterEach(() => {
    setMemberToken(null);
    vi.unstubAllGlobals();
  });

  it('sends the member token and calls the API under /api', async () => {
    const fetch = vi.fn(async (_request: Request) => Response.json({ ok: true }));
    vi.stubGlobal('fetch', fetch);
    setMemberToken('secret');

    await api.GET('/sessions/{code}', { params: { path: { code: 'ABCD' } } });

    const request = fetch.mock.calls[0][0];
    expect(new URL(request.url).pathname).toBe('/api/sessions/ABCD');
    expect(request.headers.get('Authorization')).toBe('Bearer secret');
  });

  it('sends no token before joining a Session', async () => {
    const fetch = vi.fn(async (_request: Request) => Response.json([]));
    vi.stubGlobal('fetch', fetch);
    await api.GET('/catalog/regions');
    expect(fetch.mock.calls[0][0].headers.get('Authorization')).toBeNull();
  });
});

describe('unwrap', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the data of a successful call', async () => {
    vi.stubGlobal('fetch', async () => Response.json([{ code: 'NL', name: 'Netherlands', kidsMode: true }]));
    expect(await unwrap(api.GET('/catalog/regions'))).toEqual([{ code: 'NL', name: 'Netherlands', kidsMode: true }]);
  });

  it("throws the API's error message with its status", async () => {
    vi.stubGlobal('fetch', async () => Response.json({ error: 'not_found', message: 'Session not found or expired' }, { status: 404 }));
    const error = await unwrap(api.GET('/sessions/{code}', { params: { path: { code: 'ZZZZ' } } })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: 'Session not found or expired' });
  });

  it('falls back to the status text when the error has no message', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 502, statusText: 'Bad Gateway' }));
    await expect(unwrap(api.GET('/catalog/regions'))).rejects.toMatchObject({ status: 502, message: 'Bad Gateway' });
  });
});

describe('API_EVENTS_URL', () => {
  it("points at the Session's event stream under /api", () => {
    expect(new URL(API_EVENTS_URL('AB/CD')).pathname).toBe('/api/sessions/AB%2FCD/events');
  });
});

describe('readableLogoUrl', () => {
  it('loads a TMDB logo through the API', () => {
    expect(new URL(readableLogoUrl('https://image.tmdb.org/t/p/w500/abc123.png')).pathname).toBe('/api/images/logos/abc123.png');
  });
});
