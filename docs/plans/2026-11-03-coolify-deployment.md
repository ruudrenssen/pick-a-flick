# Coolify Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the web app and API deployable as one Coolify Docker Compose resource per environment, with the Pi as staging over HTTP and the VPS as production on HTTPS.

**Architecture:** `docker-compose.coolify.yml` runs three services. `web` is nginx serving the Vite build and forwarding `/api/*` to `api:3000` with the prefix stripped and no buffering. `api` is the existing image. `redis` runs without persistence. Coolify builds the images on each server and puts its domain on `web` only.

**Tech Stack:** Docker, nginx (alpine), Node 22 (alpine), Fastify, SolidJS, Vitest.

**Spec:** [docs/specs/2026-11-03-coolify-deployment-design.md](../specs/2026-11-03-coolify-deployment-design.md)

## Global Constraints

- One pull request into `main`, merged with a merge commit. Branch: `claude/project-thread-vkal6t`.
- No domain in any committed file except the docs. `VITE_API_BASE_URL` stays at its default `/api`.
- `TMDB_TOKEN` is never committed. It comes from Coolify's environment variables.
- Redis: `redis:7-alpine`, `--save "" --appendonly no`.
- Base images: `node:22-alpine` and `nginx:alpine`, both multi-arch (the Pi builds ARM64, the VPS AMD64).
- The existing `docker-compose.yml` (local dev) is not changed.
- Keep folder READMEs current (project rule). No new UI label keys, so the locale files stay as they are.

## Review Focus

1. **SSE through nginx:** live updates must arrive at once and the stream must not drop after 60 seconds. Pinned by the `curl -N` check in Task 3.
2. **Reloading a deep link** (`/ABCD`, `/create`) must load the app, not an nginx 404. Pinned in Task 3.
3. **A new deploy must reach users:** `index.html` and `sw.js` are served with `Cache-Control: no-cache`, and hashed `/assets/*` are immutable. Pinned by header checks in Task 3.
4. **Swagger UI behind the stripped prefix:** `/api/docs` must load its CSS and JS, not 404 on `/docs/static/...`. Pinned in Task 3. If it breaks, fix it in nginx or the swagger-ui options, not by moving the API.
5. **A clipboard that exists but rejects** (permission denied, or a page without focus) must still show the link, not throw. Pinned in Task 2.

---

### Task 1: API reports its version

**Files:**
- Create: `api/src/version.ts`
- Modify: `api/src/app.ts` (OpenAPI `info.version` at line 18, the `/health` route at line 44)
- Modify: `api/openapi.json` (regenerated)
- Test: `api/test/api.test.ts:554`

**Interfaces:**
- Produces: `export const VERSION: string` in `api/src/version.ts`, read from `../package.json` relative to the module (`readFileSync(new URL('../package.json', import.meta.url))`). This resolves in dev (`src/`) and in the image (`dist/`, with `package.json` copied to `/app`).
- `GET /health` returns `{ ok: true, version: VERSION }`.

- [ ] **Step 1: Change the health test to expect the version**

```ts
it('answers the health check with the version', async () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  expect((await app.inject('/health')).json()).toEqual({ ok: true, version: pkg.version });
});
```

- [ ] **Step 2: Run it to make sure it fails.** `cd api && npx vitest run test/api.test.ts -t health`. Expected: FAIL, because `version` is missing.
- [ ] **Step 3: Add `api/src/version.ts`, return `version` from `/health`, and use `VERSION` for `info.version` in `app.ts`.**
- [ ] **Step 4: Regenerate the OpenAPI file.** `cd api && npm run openapi`. Expected: `api/openapi.json` changes only `info.version` (to `1.0.0`).
- [ ] **Step 5: Run the checks.** `cd api && npm run typecheck && npm test && npm run build`. Expected: all pass. Check that `ios/` generated code doesn't need regenerating (only `info.version` changed, and no schema changed).
- [ ] **Step 6: Commit.** `git commit -m "Report the API version in /health and the OpenAPI info"`

### Task 2: Share works on plain HTTP

**Files:**
- Modify: `web/src/components/Session.tsx:149-159` (`share()`)
- Modify: `web/src/components/Lobby.tsx` (new prop, renders the link)
- Modify: `web/src/components/Lobby.module.css` (style for the link field)
- Test: `web/test/flows.test.tsx` (next to "copies the invite link where the browser cannot share", line 451)
- Modify: `web/test/components.test.tsx:146` (Lobby gets the new prop)

**Interfaces:**
- `Lobby` gets `manualLink: Accessor<string | undefined>`. When it holds a URL, Lobby renders `<input readonly>` with that URL as its value, `aria-label={t('session.share')}`, which selects its text on focus. No new label key.
- `Session.tsx` keeps `const [manualLink, setManualLink] = createSignal<string>()`.
- `share()` order: `navigator.share` if present. Otherwise `navigator.clipboard?.writeText(url)`, and on success `setCopied(true)`. If the clipboard is missing or the promise rejects, `setManualLink(url)`.

- [ ] **Step 1: Write the failing tests in `flows.test.tsx`**

```ts
it('shows the invite link to copy where there is no share sheet or clipboard', async () => {
  // same session setup as the clipboard test
  Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  open('/ABCD');
  await userEvent.click(await screen.findByRole('button', { name: 'invite via shared link' }));
  expect((await screen.findByRole('textbox', { name: 'invite via shared link' }) as HTMLInputElement).value)
    .toBe('http://localhost:3000/ABCD');
});

it('shows the invite link to copy when the clipboard refuses', async () => {
  Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => { throw new Error('denied'); }) }, configurable: true });
  // open, click: same expectation as above, and no 'Link copied' status
});
```

- [ ] **Step 2: Run them to make sure they fail.** `cd web && npx vitest run test/flows.test.tsx -t "invite link"`. Expected: the two new tests fail, with a TypeError on the missing clipboard and no textbox found.
- [ ] **Step 3: Implement `share()` and Lobby's `manualLink`** as described in Interfaces. Pass `manualLink={() => undefined}` in `components.test.tsx`.
- [ ] **Step 4: Run the web checks.** `cd web && npm run typecheck && npm test`. Expected: all pass, including the existing share-sheet and clipboard tests.
- [ ] **Step 5: Commit.** `git commit -m "Show the invite link to copy where the browser can't share or copy"`

### Task 3: Compose file, web image and nginx

**Files:**
- Create: `web/Dockerfile`
- Create: `web/nginx.conf`
- Create: `.dockerignore` (repo root, because `web` builds with the root as its context)
- Create: `docker-compose.coolify.yml`
- Modify: `web/vite.config.ts:52` (the comment says Caddy; change it to nginx)

**Interfaces:**
- Service names `web`, `api` and `redis` are fixed, because nginx proxies to `http://api:3000/`.
- The `web` container listens on port 80. Health endpoint: `GET /nginx-health` returns 200.
- The API health check uses `wget -qO- http://localhost:3000/health`. `node:22-alpine` ships busybox wget.

- [ ] **Step 1: Write `web/Dockerfile`.**
  - Stage 1 (`node:22-alpine`): `WORKDIR /repo`, copy `locales/` and `web/package.json` + `web/package-lock.json`, `npm ci` in `web/`, copy the rest of `web/`, `npm run build`.
  - Stage 2 (`nginx:alpine`): copy `web/dist` to `/usr/share/nginx/html` and `web/nginx.conf` to `/etc/nginx/conf.d/default.conf`.
- [ ] **Step 2: Write `.dockerignore`.** Exclude `**/node_modules`, `**/dist`, `**/coverage`, `ios`, `e2e`, `artwork`, `.git`, `**/.env`.
- [ ] **Step 3: Write `web/nginx.conf`** with exactly the locations in the spec's `web/nginx.conf` section: `/api/` (trailing-slash proxy, `proxy_buffering off`, `proxy_cache off`, HTTP/1.1, `Connection ''`, `proxy_read_timeout 1h`, forwarded headers), `/assets/` (immutable for one year), the no-cache files (`index.html`, `sw.js`, `registerSW.js`, `workbox-*.js`, `manifest.webmanifest`), `/` with `try_files $uri $uri/ /index.html`, `= /nginx-health`, and gzip.
- [ ] **Step 4: Write `docker-compose.coolify.yml`** as in the spec. Add health checks (interval 10s, retries 5) and `restart: unless-stopped` on all three services. Publish no ports, because Coolify's proxy reaches `web`.
- [ ] **Step 5: Smoke test locally.** Add a throwaway override that publishes `web` on 8080 (don't commit it), then run `TMDB_TOKEN=fake docker compose -f docker-compose.coolify.yml -f <override> up --build -d`. Each check and what it should show:
  - `curl -s localhost:8080/ | grep -q '<div id="root"'`: the app's HTML.
  - `curl -s -o /dev/null -w '%{http_code}' localhost:8080/ABCD`: 200, with the same HTML.
  - `curl -s localhost:8080/api/health`: `{"ok":true,"version":"1.0.0"}`.
  - `curl -sI localhost:8080/ | grep -i cache-control`: `no-cache`.
  - `curl -sI localhost:8080/sw.js | grep -i cache-control`: `no-cache`.
  - `curl -sI localhost:8080/assets/<any hashed js>`: `immutable`.
  - `curl -s localhost:8080/api/docs/ | grep -o 'src="[^"]*"'` lists asset paths, and each one returns 200 when requested under `/api/docs/`.
  - Create a session with `curl -X POST localhost:8080/api/sessions` (a fake TMDB token makes catalog calls fail, so use the session endpoints that don't need TMDB, or run `e2e/fake-tmdb.ts` and set `TMDB_BASE_URL`). Then `curl -N` its `/api/sessions/<code>/events` with the member token. The first event must arrive at once, and a second member joining must show up without delay.
- [ ] **Step 6: Tear down.** `docker compose -f docker-compose.coolify.yml down`.
- [ ] **Step 7: Commit.** `git commit -m "Add the Coolify compose file, web image and nginx config"`

### Task 4: Deployment docs

**Files:**
- Create: `docs/deploying.md`
- Modify: `docs/branching-and-releases.md` (rewrite "Branches", "Cutting a release", "Hotfixes" and "Environments" for Coolify; drop Caddy and automatic deploys)
- Modify: `docs/README.md`, `README.md`, `web/README.md` (list the new files and how to deploy)

- [ ] **Step 1: Write `docs/deploying.md`** with the spec's "Coolify setup" steps for both environments, the DNS and port note for production, and how to check `/api/health` after a deploy.
- [ ] **Step 2: Rewrite `docs/branching-and-releases.md`** using the spec's "Releasing" steps. Staging is the Pi on the home network, deployed by hand from `main`. Production is the VPS, deployed by hand from `release/x.y`.
- [ ] **Step 3: Update the READMEs.** Check with `grep -rn -i caddy --exclude-dir=node_modules .`. Expected: no hits outside `docs/specs/` and `docs/plans/`.
- [ ] **Step 4: Commit.** `git commit -m "Document deploying with Coolify"`

### Finish

- [ ] Push, open the PR into `main` (with the attribution block), and subscribe to PR activity.
