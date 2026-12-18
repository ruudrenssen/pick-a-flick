// Movies this device's user Declined or Matched, kept for 6 months and sent
// on Create and Join so later Sessions leave them out of the Movie Pool.
import { createSignal } from 'solid-js';

const KEY = 'pick-a-flick:remembered';
/** How long a remembered movie stays out of new Sessions. */
export const REMEMBER_MS = 183 * 24 * 60 * 60 * 1000;
/** The API accepts at most this many ids. */
export const MAX_EXCLUDED = 2000;

const [version, setVersion] = createSignal(0);
/** Changes whenever the list changes, so views can follow it. */
export const rememberedVersion = version;

type Entries = Record<string, number>;

function read(): Entries {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([id, at]) => /^[1-9]\d*$/.test(id) && typeof at === 'number'),
    );
  } catch {
    return {};
  }
}

function write(entries: Entries): void {
  try {
    if (Object.keys(entries).length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    // Without storage, nothing is remembered.
  }
}

/** The entries still within REMEMBER_MS, newest first. */
function live(now: number): Array<[string, number]> {
  return Object.entries(read())
    .filter(([, at]) => now - at < REMEMBER_MS)
    .sort((a, b) => b[1] - a[1]);
}

export function remember(movieId: number, now = Date.now()): void {
  write({ ...Object.fromEntries(live(now)), [movieId]: now });
  setVersion((v) => v + 1);
}

/** The remembered ids to send to the API, newest first; drops expired ones from storage. */
export function excludedIds(now = Date.now()): number[] {
  const kept = live(now).slice(0, MAX_EXCLUDED);
  write(Object.fromEntries(kept));
  return kept.map(([id]) => Number(id));
}

export function hasRemembered(now = Date.now()): boolean {
  return live(now).length > 0;
}

export function forgetAll(): void {
  write({});
  setVersion((v) => v + 1);
}

/** `{ excluded }` for a Create or Join body, or nothing when no movie is remembered. */
export function excludedBody(): { excluded?: number[] } {
  const excluded = excludedIds();
  return excluded.length > 0 ? { excluded } : {};
}
