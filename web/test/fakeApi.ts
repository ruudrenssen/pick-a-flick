import { vi } from 'vitest';

type Handler = (request: Request) => unknown | Promise<unknown>;

/**
 * Stubs fetch with a tiny router: `'GET /catalog/regions': () => [...]`.
 * A handler may return a Response for non-200 answers. Unrouted calls fail the test.
 */
export function fakeApi(routes: Record<string, Handler>) {
  const calls: Array<{ route: string; body: unknown; authorization: string | null }> = [];
  const fetch = vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname.replace(/^\/api/, '');
    const entry = Object.entries(routes).find(([route]) => {
      const [method, pattern] = route.split(' ');
      const regex = new RegExp(`^${pattern.replace(/\{\w+\}/g, '[^/]+')}$`);
      return method === request.method && regex.test(path);
    });
    const body = request.method === 'GET' ? undefined : await request.clone().json().catch(() => undefined);
    calls.push({ route: `${request.method} ${path}`, body, authorization: request.headers.get('Authorization') });
    if (!entry) throw new Error(`Unexpected API call: ${request.method} ${path}`);
    const result = await entry[1](request);
    return result instanceof Response ? result : Response.json(result);
  });
  vi.stubGlobal('fetch', fetch);
  return calls;
}

export const languages = [
  { code: 'en', englishName: 'English', nativeName: 'English', fallbacks: ['en-US'] },
  { code: 'nl', englishName: 'Dutch', nativeName: 'Nederlands', fallbacks: ['en-US'] },
  { code: 'nl-NL', englishName: 'Dutch', nativeName: 'Nederlands', fallbacks: ['nl', 'en-US'] },
];

/** A Movie as the API sends it, with no artwork, credits or facts. */
export const movie = (id: number) => ({
  id,
  title: `Movie ${id}`,
  overview: `About movie ${id}`,
  releaseDate: '2024-05-01',
  posterUrl: null,
  voteAverage: 7.25,
  logoUrl: null as string | null,
  credits: { directors: [] as string[], writers: [] as string[], music: [] as string[], cast: [] as Array<{ name: string; character: string; profileUrl: string | null }> },
  genres: [] as string[],
  originCountries: [] as string[],
  originalLanguage: null as string | null,
  certification: null as string | null,
  services: [] as Array<{ id: number; name: string; logoUrl: string | null }>,
});

export const member = { id: 'm1', nickname: 'Rudy', language: 'en-US', isHost: true };
/** A second Member, who joined after the Host. */
export const guest = { id: 'm2', nickname: 'Sam', language: 'en-US', isHost: false };
/** A one-Member Session that is voting, unless overridden. */
export const sessionView = (overrides: object = {}) => ({
  code: 'ABCD',
  status: 'voting',
  settings: { region: 'NL', providers: [8], kidsMode: false, shuffle: false },
  you: member,
  members: [member],
  moviesLeft: 250,
  poolSize: 250,
  canLoadMore: false,
  match: null,
  ...overrides,
});

/** Stands in for EventSource, which jsdom lacks; tests fire events by hand. */
export class FakeEventSource {
  static last: FakeEventSource | null = null;
  listeners = new Map<string, () => void>();
  closed = false;
  constructor(readonly url: string) {
    FakeEventSource.last = this;
  }
  addEventListener(type: string, listener: () => void) {
    this.listeners.set(type, listener);
  }
  emit(type: string) {
    this.listeners.get(type)?.();
  }
  close() {
    this.closed = true;
  }
}
