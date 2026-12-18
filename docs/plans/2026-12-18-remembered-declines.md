# Remembered Declines and Unlocked Vote Buttons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Voting never waits on other Members, and movies a phone's user Declined (or matched) stay out of later Sessions for 6 months.

**Architecture:** The web Session page stops tying background reloads to `busy`, and drops reloads that are older than the member's own last action. Each phone keeps a dated list of TMDB ids in local storage and sends the live ones as `excluded` on Create and Join; the domain keeps the union per Session and takes those ids out of the fresh pool and out of every later batch.

**Tech Stack:** TypeScript, Fastify + typebox, vitest (api + web), SolidJS, Playwright (e2e).

**Spec:** `docs/specs/2026-12-18-remembered-declines-design.md`

## Global Constraints

- A remembered entry expires 6 months after it was added: `REMEMBER_MS = 183 * 24 * 60 * 60 * 1000`. Remembering the same id again resets its time.
- Remembered: Declines, and the Session's matched movie. Approves are never remembered.
- `excluded`: optional, array of integers ≥ 1, at most `MAX_EXCLUDED = 2000` items (schema rejects longer).
- Nobody can see whose list excluded a movie: `excluded` never appears in any response.
- A Member who leaves keeps their ids excluded for that Session.
- Web only; no iOS code changes. New locale keys go in all 10 files in `locales/`, then regenerate `ios/PickAFlick/Resources/Localizable.xcstrings` with `node scripts/locales-to-xcstrings.mjs` (the drift check needs it).
- Never destructure props in Solid components. One file per component in `web/`.
- Keep the folder README.md files current when a folder gets a new file.

## Review Focus

1. **Sessions already in Redis have no `excluded` field** — reading one must behave as an empty set (test in Task 2).
2. **Every movie of the first batch is excluded** — Create still succeeds, and Start goes straight to "exhausted" with Load more, instead of a forever "waiting" (test in Task 2).
3. **Corrupt or missing local storage** (bad JSON, storage throws in private mode) — the app works and sends no `excluded` (test in Task 4).
4. **A reload finishing after the member's own vote** — must not bring back the movie they just voted on (test in Task 1).
5. **Duplicates and ids not in the pool in `excluded`** — accepted, no error, no effect beyond the matching ids (test in Task 2).

---

### Task 1: Background reloads don't lock the vote buttons

**Files:**
- Modify: `web/src/components/Session.tsx`
- Test: `web/test/flows.test.tsx`

**Interfaces:**
- Produces: nothing new for other tasks. `run()` keeps its signature and stays the only thing that sets `busy`.

- [ ] **Step 1: Write the failing tests** in `flows.test.tsx`:
  - `it('keeps the vote buttons enabled while another member's vote reloads the session')`: session voting with movie 1; `GET /sessions/{code}/current` returns a promise that the test holds open on the second call. Emit `pool_changed` on `FakeEventSource.last`. While the reload is pending: `expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(false)`, and the same for Decline.
  - `it('ignores a reload that finishes after your own vote')`: first `current` returns movie 1; emit `pool_changed`, and hold that second `current` call open; click Approve (POST votes returns movie 2); then resolve the held call with movie 1. Expect the heading `Movie 2` still shown and `Movie 1` gone.
- [ ] **Step 2: Run** `cd web && npx vitest run test/flows.test.tsx -t "reload"` — Expected: both FAIL (buttons disabled; Movie 1 comes back).
- [ ] **Step 3: Implement in `Session.tsx`:**
  - `refresh()` no longer goes through `run()`. It catches errors the same way (401 → `props.onUnauthorized()`, else `setError`), and clears the error on success.
  - A counter `let generation = 0`. Every `run()` action increments it at its start; `refresh()` reads it before fetching and applies its results only if it is unchanged when they arrive. `refresh()` itself also increments it, so of two overlapping reloads only the newest applies.
  - Places that `await refresh()` inside `run()` (language change) keep working: the inner refresh increments the counter after the action's own increment, so it still applies.
- [ ] **Step 4: Run** `cd web && npx vitest run test/flows.test.tsx` — Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "Keep vote buttons enabled while other members vote" -- web/src/components/Session.tsx web/test/flows.test.tsx`

### Task 2: Domain keeps an excluded set and the real pool size

**Files:**
- Modify: `api/src/domain/session.ts`
- Test: `api/test/session.test.ts`

**Interfaces:**
- Produces:
  - `SessionState.excluded?: number[]` (optional so old Redis states parse; treat missing as `[]`).
  - `createSession(input: { …existing…, excluded?: number[] }): SessionState` — stores the unique ids, then appends movies skipping excluded ids. Still throws `unprocessable` only when TMDB returned no movies at all (before exclusion).
  - `addMember(state, member, excluded: number[] = []): SessionEvent[]` — after the existing checks, merges ids into `state.excluded` and removes them from `state.fresh`.
  - `poolSize(state: SessionState): number` — size of the union of `fresh`, `forwarded`, `Object.values(holding)`, and `Object.keys(votes)` ids.
  - `start()` returns `[{ type: 'session_started' }, ...checkExhausted(state)]`.
  - `appendMovies` skips ids in `state.excluded` (so `loadMoreMovies` does too).

- [ ] **Step 1: Write the failing tests** in `session.test.ts`:
  - `excluded movies from the Host are never handed out`: create with movies [1,2,3], `excluded: [2]`; start; voting through `currentTurn`/`castVote` decline yields 1 then 3 then exhausted.
  - `a joining member's excluded movies leave the pool for everyone`: Host without list, guest joins with `[1, 1, 99]`; `state.fresh` equals `[2, 3]`; `state.excluded` sorted equals `[1, 99]`.
  - `load more skips excluded movies`: excluded `[4]`, exhaust, `loadMoreMovies` with movies [4,5] → fresh `[5]`.
  - `start goes straight to exhausted when every movie is excluded`: movies [1], excluded [1]; `start` returns events including `{ type: 'exhausted' }`, status `'exhausted'`.
  - `a state without excluded (stored before this change) still accepts members and batches`: `delete state.excluded`, then `addMember(state, m)` and `appendMovies` via `loadMoreMovies` work.
  - `poolSize counts each movie once`: after one Approve (movie in votes and forwarded) and one hold, `poolSize` equals the number of distinct movies.
- [ ] **Step 2: Run** `cd api && npx vitest run test/session.test.ts` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the Interfaces above in `session.ts`.
- [ ] **Step 4: Run** `cd api && npx vitest run test/session.test.ts && npm run typecheck` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Keep excluded movies out of the Movie Pool" -- api/src/domain/session.ts api/test/session.test.ts`

### Task 3: API accepts `excluded` and sends `poolSize`

**Files:**
- Modify: `api/src/routes/sessions.ts`, `api/src/routes/schemas.ts`, `api/src/service.ts`, `api/openapi.json` (regenerated), `web/src/api/schema.d.ts` (regenerated), `CONTEXT.md` (add "Excluded movies" to the glossary)
- Test: `api/test/api.test.ts`

**Interfaces:**
- Consumes: Task 2's `createSession({ excluded })`, `addMember(state, member, excluded)`, `poolSize(state)`.
- Produces:
  - Request bodies: `POST /sessions` and `POST /sessions/{code}/members` take `excluded?: number[]` (`Type.Array(Type.Integer({ minimum: 1 }), { maxItems: MAX_EXCLUDED, description: 'TMDB ids this device's user declined or matched before. Kept out of the Movie Pool for everyone.' })`). Export `MAX_EXCLUDED = 2000` from `schemas.ts`.
  - `SessionService.create(nickname, settings, language?, excluded?: number[])`, `SessionService.join(code, nickname, language?, excluded?: number[])`.
  - `SessionView.poolSize: number` (`Type.Integer({ description: 'Movies in the Movie Pool so far, for progress' })`), computed with `poolSize(state)` in `view()`.

- [ ] **Step 1: Write the failing tests** in `api.test.ts`:
  - `create and join take excluded movies out of the pool`: fake MovieSource returns movies [1,2,3]; create with `excluded: [1]`, join with `excluded: [2]`, start; `GET /current` for the Host returns movie 3; response bodies have no `excluded` key; `poolSize` is 1.
  - `rejects more than 2000 excluded movies`: create with 2001 ids → 400.
- [ ] **Step 2: Run** `cd api && npx vitest run test/api.test.ts -t excluded` — Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces above.
- [ ] **Step 4: Regenerate** `cd api && npm run openapi && cd ../web && npm run generate:api`, then run `cd api && npm test && npm run typecheck` and `cd web && npm run typecheck` — Expected: PASS (openapi.test.ts drift check included).
- [ ] **Step 5: Commit** the files listed above.

### Task 4: Web remembers declines and matches, sends them, shows real progress

**Files:**
- Create: `web/src/session/remembered.ts`
- Modify: `web/src/components/Session.tsx`, `web/src/pages/Create.tsx`, `web/src/components/JoinSession.tsx`, `web/src/components/Voting.tsx`, `web/src/session/README.md`
- Test: `web/test/remembered.test.ts` (new), `web/test/flows.test.tsx`

**Interfaces:**
- Consumes: Task 3's `excluded` body field and `SessionView.poolSize`.
- Produces (in `remembered.ts`, storage key `pick-a-flick:remembered`, value JSON `Record<string, number>` of id → ms added):
  - `remember(movieId: number, now = Date.now()): void`
  - `excludedIds(now = Date.now()): number[]` — live ids only, at most `MAX_EXCLUDED` (2000) newest; also rewrites storage without expired entries.
  - `hasRemembered(now = Date.now()): boolean`
  - `forgetAll(): void`
  - All four swallow storage errors and treat unreadable JSON as empty, like `tokens.ts`.
  - A Solid signal export `rememberedVersion` (bumped by `remember`/`forgetAll`) so Task 5's header can react.

- [ ] **Step 1: Write the failing tests:**
  - `remembered.test.ts`: `forgets an entry 183 days after it was added` (remember at t, `excludedIds(t + 183d - 1)` has it, `excludedIds(t + 183d)` doesn't); `remembering again resets the time`; `keeps the 2000 newest`; `reads broken JSON as empty`; `works without storage` (stub `localStorage.getItem` to throw → `[]`, `remember` doesn't throw).
  - `flows.test.tsx`: `sends remembered movies when creating and joining` (seed storage, assert both request bodies have `excluded: [ids]`); `remembers a declined movie but not an approved one`; `remembers the match` (emit `match` as in the existing match test, then storage contains 7); `shows progress from the pool size` (sessionView `{ poolSize: 10, moviesLeft: 5 }` → progress bar style width `50%`).
- [ ] **Step 2: Run** `cd web && npx vitest run test/remembered.test.ts test/flows.test.tsx` — Expected: new tests FAIL.
- [ ] **Step 3: Implement:**
  - `remembered.ts` per Interfaces.
  - `Session.tsx`: after a successful decline vote, `remember(movieId)`; whenever the Session view has `status === 'matched'` and a `match`, `remember(match.id)`.
  - `Create.tsx` and `JoinSession.tsx`: send `excluded: excludedIds()` (leave it out when empty).
  - `Voting.tsx`: take `poolSize: () => number`; progress = `(poolSize - moviesLeft) / poolSize * 100`, 0 when `poolSize` is 0. Pass it from `Session.tsx`.
- [ ] **Step 4: Run** `cd web && npm test && npm run typecheck` — Expected: PASS.
- [ ] **Step 5: Commit** the files listed above.

### Task 5: "Forget my declines" in the header

**Files:**
- Create: `web/src/components/ForgetDeclines.tsx`
- Modify: `web/src/components/Layout.tsx`, all 10 `locales/*.json`, `ios/PickAFlick/Resources/Localizable.xcstrings` (regenerated), `web/src/components/README.md`
- Test: `web/test/components.test.tsx`

**Interfaces:**
- Consumes: Task 4's `hasRemembered()`, `forgetAll()`, `rememberedVersion`.
- Produces: `<ForgetDeclines />`, rendered in `Layout.tsx` right after `<LanguagePicker />`. A `.header-action` button, shown only while `hasRemembered()` is true, that opens a `<dialog>` built like the leave dialog (Cancel autofocused, primary confirm).
- Locale keys (English copy fixed here; other languages translated, same placeholders — none):
  - `remembered.forget`: "Forget my declines"
  - `remembered.title`: "Forget your declines?"
  - `remembered.intro`: "Movies you declined or matched before will show up again in new sessions."
  - `remembered.keep`: "Keep them"
  - `remembered.confirm`: "Forget"

- [ ] **Step 1: Write the failing tests** in `components.test.tsx`:
  - `hides Forget my declines when nothing is remembered`.
  - `forgets declines only after confirming`: seed one entry; click "Forget my declines"; click "Keep them" → entry still stored; open again, click "Forget" → storage empty and the button is gone.
- [ ] **Step 2: Run** `cd web && npx vitest run test/components.test.tsx -t declines` — Expected: FAIL.
- [ ] **Step 3: Implement** the component, add the keys to all 10 locale files, run `node scripts/locales-to-xcstrings.mjs`.
- [ ] **Step 4: Run** `cd web && npm test && npm run typecheck` and `node --test scripts/` — Expected: PASS (i18n test checks every locale has every key).
- [ ] **Step 5: Commit** the files listed above.

### Task 6: End-to-end check

**Files:**
- Modify: `e2e/tests/session.spec.ts`

- [ ] **Step 1: Write the test** `a declined movie stays out of the next session on the same phone`: create a Session, start, Decline the first movie (note its title), leave; create a second Session on the same page, start; the first movie shown has a different title, and that title never appears before exhausting the fake TMDB list's first page (or check the first two turns).
- [ ] **Step 2: Run** `cd e2e && npm test -- --trace off -g "declined movie"` — Expected: PASS (it exercises Tasks 2–4 together; if Redis/the fake TMDB can't run here, say so and run it on Rudy's Mac).
- [ ] **Step 3: Run all suites once:** `cd api && npm test`, `cd web && npm test`, `cd e2e && npm test -- --trace off` — Expected: PASS.
- [ ] **Step 4: Commit** `git commit -m "Check remembered declines end to end" -- e2e/tests/session.spec.ts`
