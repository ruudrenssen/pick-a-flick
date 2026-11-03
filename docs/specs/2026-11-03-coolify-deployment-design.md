# Deploying with Coolify: design

Date: 2026-11-03. Status: approved in conversation, awaiting spec review.

## Goal

Release the web app and the API to servers that Rudy manages through **Coolify**: a Raspberry Pi for staging and a VPS for production. Both servers are already connected to Coolify over SSH. This replaces the earlier plan of Docker Compose plus Caddy run by hand on the VPS.

Success means:

- Rudy can deploy `main` to the Pi and a `release/x.y` branch to the VPS with the Deploy button in Coolify, with no steps on the servers themselves.
- Production serves the app on `https://moviematch.tech` with a valid certificate, and staging serves it over plain HTTP on the home network.
- Invite links (`/<CODE>`), live updates (SSE) and the API docs work through the deployed setup.
- `/api/health` shows which version is running.

## Decisions

| Topic | Decision |
| --- | --- |
| Servers | The Pi is **staging** and deploys `main`. The VPS is **production** and deploys `release/x.y`. |
| Where Coolify runs | At home. GitHub cannot reach it, so there are no push webhooks. |
| Deploy trigger | By hand, with the Deploy button in Coolify, for both environments. |
| Image builds | Coolify builds the images on each server from the Git branch. There is no registry and no GitHub Actions build. The Pi builds ARM64 and the VPS builds AMD64. |
| Coolify resources | One **Docker Compose** resource per environment, from `docker-compose.coolify.yml` in the repo. |
| Staging access | Home network only, over plain HTTP, on the Pi's hostname or IP. Installing the PWA and the native share sheet do not work there, and that is accepted. |
| Production domain | `moviematch.tech`, which is still temporary. The domain is set only in Coolify's domain field. Moving it later means changing that field and redeploying, and people who installed the app have to install it again. |
| Releases | `release/x.y` branches stay. For a release, Rudy points the production resource at the new branch and deploys. |
| Redis | Redis 7, one per environment, with no persistence. |

## What goes into the repo

### `web/Dockerfile`

A two-stage build with the **repo root** as the build context, because the web app imports the shared `locales/` folder.

1. `node:22-alpine`: copy `web/` and `locales/`, run `npm ci` and `npm run build` in `web/`.
2. `nginx:alpine`: copy `web/dist` to the web root and `web/nginx.conf` as the server config. Expose port 80.

`VITE_API_BASE_URL` stays at its default of `/api`, so the image does not depend on any domain. The same image works on staging and production.

### `web/nginx.conf`

- `location /api/`: proxy to `http://api:3000/`. The trailing slash strips the `/api` prefix, which matches the Vite dev proxy. Set `proxy_buffering off`, `proxy_cache off`, `proxy_http_version 1.1`, `proxy_set_header Connection ''` and a long `proxy_read_timeout` (1 hour), so the SSE stream stays open. Forward `Host`, `X-Forwarded-For` and `X-Forwarded-Proto`.
- `location /assets/`: long-lived caching (`Cache-Control: public, max-age=31536000, immutable`), because Vite hashes these file names.
- `index.html`, `sw.js`, `registerSW.js`, `workbox-*.js` and `manifest.webmanifest`: `Cache-Control: no-cache`, so a deploy reaches users straight away.
- `location /`: `try_files $uri $uri/ /index.html`, so `/<CODE>` and other app routes open the SPA.
- `location = /nginx-health`: returns 200, for the container health check.
- gzip on for text types.

### `docker-compose.coolify.yml` (repo root)

```yaml
services:
  web:
    build:
      context: .
      dockerfile: web/Dockerfile
    depends_on:
      api:
        condition: service_healthy
    healthcheck: # wget http://localhost/nginx-health
  api:
    build: ./api
    environment:
      REDIS_URL: redis://redis:6379
      TMDB_TOKEN: ${TMDB_TOKEN}
    depends_on: [redis]
    healthcheck: # wget http://localhost:3000/health
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--save", "", "--appendonly", "no"]
```

- Only `web` gets a domain in Coolify. `api` and `redis` publish no ports.
- `TMDB_TOKEN` is filled in through Coolify's environment variables, one per environment. It is never committed.
- The existing `docker-compose.yml` stays as it is, for local development.

### Version in `/health`

`GET /health` returns `{ ok: true, version }`, with the version read from `api/package.json` when the API starts. The OpenAPI `info.version` uses the same value instead of the hard-coded `0.1.0`. The web app's version is not shown yet (that would be a separate change).

### Sharing over plain HTTP

`share()` in `web/src/components/Session.tsx` calls `navigator.clipboard.writeText` when `navigator.share` is missing. On a plain-HTTP origin `navigator.clipboard` is undefined, so the call throws. The fix:

- Use `navigator.share` if it exists, then `navigator.clipboard` if it exists.
- If neither exists, or the clipboard call fails, show the invite link as selectable text so it can be copied by hand.

The service worker does not register on plain HTTP. vite-plugin-pwa already checks for `serviceWorker` in `navigator`, so nothing needs to change there.

## Coolify setup (by hand, documented)

New file `docs/deploying.md` with the steps for each environment:

1. In the project, add a resource: **Docker Compose**, from the GitHub repo (public repository or the GitHub App), and pick the server (Pi or VPS).
2. Branch: `main` on the Pi, and the current `release/x.y` on the VPS. Compose file: `docker-compose.coolify.yml`.
3. Environment variable: `TMDB_TOKEN`.
4. Domain on the `web` service: `http://<pi-hostname-or-ip>` for staging and `https://moviematch.tech` for production. Coolify gets the Let's Encrypt certificate for production.
5. Click Deploy. Check `/api/health`.

For production, the DNS A and AAAA records for `moviematch.tech` point at the VPS, and ports 80 and 443 are open there.

## Releasing

`docs/branching-and-releases.md` is rewritten for Coolify, and Caddy and the automatic deploys are removed from it:

1. Deploy `main` to staging and check it on the Pi.
2. Cut `release/x.y` from `main`, and bump `version` in `api/package.json` and `web/package.json` on it.
3. In Coolify, set the production resource's branch to `release/x.y` and click Deploy.
4. Tag `vx.y.0` on the release branch.
5. Hotfix: a pull request into `release/x.y`, a patch version bump, Deploy, tag `vx.y.z`, then cherry-pick into `main`.

The READMEs of the folders that change (root, `web/`, `docs/`) are updated.

## Testing

- **Unit:** the share fallback (no `navigator.share` and no `navigator.clipboard` shows the link; a failing clipboard shows the link), and `/health` returning the package version.
- **Local smoke test** (`docker compose -f docker-compose.coolify.yml up --build` with a fake TMDB token):
  - `/` loads the app.
  - `/ABCD` loads the app (SPA fallback).
  - `/api/health` returns the version.
  - `/api/docs` shows Swagger UI.
  - `/api/sessions/<code>/events` streams through nginx without buffering.
- **Real check:** Rudy deploys to the Pi from Coolify. Production follows at the first release.

## Out of scope

- Push-to-deploy and webhooks, because Coolify isn't reachable from GitHub.
- Images built in CI and a container registry.
- A public HTTPS staging environment.
- App icons, monitoring, backups (Redis holds only short-lived sessions), and the iPhone app's API URL.
