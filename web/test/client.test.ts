import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, readableLogoUrl, setMemberToken } from '../src/api/client';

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
});

describe('readableLogoUrl', () => {
  it('loads a TMDB logo through the API', () => {
    expect(new URL(readableLogoUrl('https://image.tmdb.org/t/p/w500/abc123.png')).pathname).toBe('/api/images/logos/abc123.png');
  });
});
